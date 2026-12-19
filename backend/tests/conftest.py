import os
import tempfile
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

# Configure test environment BEFORE importing app modules
_TEST_SECRET = "test-secret-key-at-least-32-chars-long-for-pytest-only"
os.environ.setdefault("SECRET_KEY", _TEST_SECRET)
os.environ.setdefault("COOKIE_SECURE", "false")
os.environ.setdefault("APP_ENV", "testing")

from app.core.config import get_settings  # noqa: E402
from app.core.rate_limit import rate_limiter  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.seed import seed_database  # noqa: E402
from app.db.session import build_engine, get_db  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models import Role, User  # noqa: E402


@pytest.fixture()
def test_db_path() -> Generator[str, None, None]:
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    yield path
    try:
        os.remove(path)
    except OSError:
        pass


@pytest.fixture()
def upload_tmp_dir(tmp_path) -> str:
    d = tmp_path / "uploads"
    d.mkdir(parents=True, exist_ok=True)
    return str(d)


@pytest.fixture()
def db_session(test_db_path: str, upload_tmp_dir: str) -> Generator[Session, None, None]:
    test_url = os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{test_db_path}"
    os.environ["DATABASE_URL"] = test_url
    os.environ["UPLOAD_DIR"] = upload_tmp_dir
    get_settings.cache_clear()

    engine = build_engine(test_url)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    seed_database(session)
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    rate_limiter.reset()
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def admin_user(db_session: Session) -> User:
    role = db_session.query(Role).filter(Role.name == "administrator").one()
    user = User(
        full_name="Test Admin",
        email="admin@civiclens.org",
        password_hash=hash_password("AdminPass123!"),
        role_id=role.id,
        city_code="DAC",
        assigned_zone="All Zones",
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def auth_headers(client: TestClient, email: str, password: str) -> dict[str, str]:
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def register_citizen(client: TestClient, email: str, full_name: str = "Citizen User") -> tuple[dict, dict[str, str]]:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "StrongPassword123!",
            "phone": "+8801711000000",
            "city_code": "DAC",
            "assigned_zone": "DNCC Zone 4",
        },
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data["user"], {"Authorization": f"Bearer {data['access_token']}"}
