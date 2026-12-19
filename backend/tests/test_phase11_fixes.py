import io
import json
import logging
import os
import subprocess
import sys
import uuid
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi import UploadFile
from PIL import Image
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import StructuredJSONFormatter, redact_mapping
from app.db.seed import _validate_bootstrap_admin, seed_database
from app.models import User
from app.services import storage_service


def _png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=(20, 184, 166)).save(buf, format="PNG")
    return buf.getvalue()


def test_alembic_fresh_database_upgrade_and_downgrade(tmp_path: Path):
    """Verify 0001 -> 0002 works cleanly on a completely new database without duplicate-column errors."""
    db_file = tmp_path / "fresh_migration_test.db"
    env = os.environ.copy()
    env["DATABASE_URL"] = f"sqlite:///{db_file}"
    env["SECRET_KEY"] = "test-secret-key-at-least-32-chars-long-alembic"

    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cmd = [sys.executable, "-m", "alembic"]

    up = subprocess.run(
        alembic_cmd + ["upgrade", "head"],
        cwd=str(backend_dir),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert up.returncode == 0, f"alembic upgrade head failed:\n{up.stdout}\n{up.stderr}"

    # Running upgrade head again is a clean no-op
    up2 = subprocess.run(
        alembic_cmd + ["upgrade", "head"],
        cwd=str(backend_dir),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert up2.returncode == 0, f"repeat upgrade failed:\n{up2.stderr}"

    down = subprocess.run(
        alembic_cmd + ["downgrade", "base"],
        cwd=str(backend_dir),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert down.returncode == 0, f"alembic downgrade base failed:\n{down.stderr}"


def test_s3_storage_adapter_upload_signed_url_and_delete(monkeypatch):
    """Verify S3/R2 storage adapter invokes private put_object, presigned URL, get_object, delete_object."""
    monkeypatch.setenv("STORAGE_BACKEND", "s3")
    monkeypatch.setenv("S3_ENDPOINT_URL", "https://example-account.r2.cloudflarestorage.com")
    monkeypatch.setenv("S3_BUCKET_NAME", "civiclens-test-bucket")
    monkeypatch.setenv("S3_ACCESS_KEY_ID", "test-access-key")
    monkeypatch.setenv("S3_SECRET_ACCESS_KEY", "test-secret-key")
    get_settings.cache_clear()

    mock_client = MagicMock()
    mock_client.generate_presigned_url.return_value = "https://signed.example.com/object"
    mock_body = MagicMock()
    mock_body.read.return_value = _png_bytes()
    mock_client.get_object.return_value = {"Body": mock_body}

    try:
        with patch.object(storage_service, "_create_s3_client", return_value=mock_client):
            upload = UploadFile(
                filename="photo.png",
                file=io.BytesIO(_png_bytes()),
                headers={"content-type": "image/png"},
            )
            import asyncio

            orig, key, mime, size, sha, w, h = asyncio.run(
                storage_service.validate_and_store_image(upload, uuid.uuid4())
            )
            assert orig == "photo.png"
            assert mime == "image/png"
            assert size > 0 and len(sha) == 64 and w == 32 and h == 32
            mock_client.put_object.assert_called_once()
            assert mock_client.put_object.call_args.kwargs["ACL"] == "private"

            signed = storage_service.get_signed_image_url(key)
            assert signed == "https://signed.example.com/object"

            data = storage_service.read_image_bytes(key)
            assert len(data) == size

            storage_service.delete_stored_image(key)
            mock_client.delete_object.assert_called_once()
    finally:
        get_settings.cache_clear()


def test_structured_logging_redacts_secrets_and_request_id(client):
    redacted = redact_mapping(
        {
            "path": "/api/v1/auth/login",
            "password": "super-secret-password",
            "authorization": "Bearer eyJ...",
            "s3_secret_access_key": "r2-secret",
            "nested": {"cookie": "sid=abc", "email": "user@example.org", "ok": "keep"},
        }
    )
    assert redacted["password"] == "[REDACTED]"
    assert redacted["authorization"] == "[REDACTED]"
    assert redacted["s3_secret_access_key"] == "[REDACTED]"
    assert redacted["nested"]["cookie"] == "[REDACTED]"
    assert redacted["nested"]["email"] == "[REDACTED]"
    assert redacted["nested"]["ok"] == "keep"

    formatter = StructuredJSONFormatter()
    record = logging.LogRecord(
        name="civiclens.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="test_event",
        args=(),
        exc_info=None,
    )
    record.context = {"password": "hidden", "status_code": 200}
    parsed = json.loads(formatter.format(record))
    assert parsed["level"] == "INFO"
    assert parsed["context"]["password"] == "[REDACTED]"
    assert parsed["context"]["status_code"] == 200
    assert "timestamp" in parsed and "request_id" in parsed

    # Verify X-Request-ID header propagates
    resp = client.get("/api/v1/healthz", headers={"X-Request-ID": "audit-req-123"})
    assert resp.status_code == 200
    assert resp.headers["x-request-id"] == "audit-req-123"


def test_seed_idempotent_and_rejects_weak_prod_password(db_session: Session, monkeypatch):
    # Weak password rejected in production
    with pytest.raises(ValueError, match="too weak"):
        _validate_bootstrap_admin("admin@civiclens.org", "password123", "production")

    # Configure strong bootstrap admin and run seed twice
    monkeypatch.setenv("BOOTSTRAP_ADMIN_EMAIL", "seedadmin@civiclens.org")
    monkeypatch.setenv("BOOTSTRAP_ADMIN_PASSWORD", "VeryStrongUniquePass!2026")
    get_settings.cache_clear()
    try:
        first = seed_database(db_session)
        assert first["admin_created"] == 1
        admin_row = db_session.query(User).filter(User.email == "seedadmin@civiclens.org").one()
        original_hash = admin_row.password_hash

        # Second run with different password must NOT overwrite existing admin password
        monkeypatch.setenv("BOOTSTRAP_ADMIN_PASSWORD", "AnotherDifferentStrongPass!2027")
        get_settings.cache_clear()
        second = seed_database(db_session)
        assert second == {
            "permissions_added": 0,
            "roles_added": 0,
            "role_permissions_added": 0,
            "categories_added": 0,
            "admin_created": 0,
        }
        db_session.refresh(admin_row)
        assert admin_row.password_hash == original_hash
    finally:
        get_settings.cache_clear()
