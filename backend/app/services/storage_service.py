import hashlib
import io
import uuid
from pathlib import Path
from typing import Optional, Tuple

from fastapi import UploadFile, status
from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.logging import get_logger

logger = get_logger("storage")

MIME_TO_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

FORMAT_TO_MIME = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}


def _create_s3_client():
    import boto3
    from botocore.config import Config

    settings = get_settings()
    if not settings.s3_bucket_name or not settings.s3_access_key_id or not settings.s3_secret_access_key:
        raise AppError(
            message="Object storage is not properly configured.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            code="STORAGE_NOT_CONFIGURED",
        )
    kwargs = {
        "service_name": "s3",
        "aws_access_key_id": settings.s3_access_key_id,
        "aws_secret_access_key": settings.s3_secret_access_key,
        "region_name": settings.s3_region or "auto",
        "config": Config(signature_version="s3v4"),
    }
    if settings.s3_endpoint_url:
        kwargs["endpoint_url"] = settings.s3_endpoint_url
    return boto3.client(**kwargs)


def _store_bytes_local(storage_key: str, data: bytes) -> None:
    settings = get_settings()
    upload_root = Path(settings.upload_dir).resolve()
    target_path = (upload_root / storage_key).resolve()
    if not str(target_path).startswith(str(upload_root)):
        raise AppError(
            message="Invalid upload destination path.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_PATH",
        )
    target_path.parent.mkdir(parents=True, exist_ok=True)
    target_path.write_bytes(data)


def _store_bytes_s3(storage_key: str, data: bytes, mime_type: str) -> None:
    settings = get_settings()
    client = _create_s3_client()
    client.put_object(
        Bucket=settings.s3_bucket_name,
        Key=storage_key,
        Body=data,
        ContentType=mime_type,
        ACL="private",
    )


def get_signed_image_url(storage_key: str) -> Optional[str]:
    """Generate a short-lived private signed URL when using S3/R2 storage."""
    settings = get_settings()
    if settings.storage_backend != "s3":
        return None
    client = _create_s3_client()
    return client.generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.s3_bucket_name, "Key": storage_key},
        ExpiresIn=settings.s3_signed_url_expire_seconds,
    )


def read_image_bytes(storage_key: str) -> bytes:
    """Retrieve stored image bytes safely from local disk or S3/R2."""
    settings = get_settings()
    if settings.storage_backend == "s3":
        client = _create_s3_client()
        try:
            obj = client.get_object(Bucket=settings.s3_bucket_name, Key=storage_key)
            return obj["Body"].read()
        except Exception as exc:
            logger.error(
                "Failed to fetch image from object storage",
                extra={"context": {"storage_key": storage_key, "error": type(exc).__name__}},
            )
            raise AppError(
                message="Stored image file could not be found.",
                status_code=status.HTTP_404_NOT_FOUND,
                code="FILE_NOT_FOUND",
            )

    upload_root = Path(settings.upload_dir).resolve()
    target_path = (upload_root / storage_key).resolve()
    if not str(target_path).startswith(str(upload_root)) or not target_path.exists():
        raise AppError(
            message="Stored image file could not be found.",
            status_code=status.HTTP_404_NOT_FOUND,
            code="FILE_NOT_FOUND",
        )
    return target_path.read_bytes()


def delete_stored_image(storage_key: str) -> None:
    """Safely delete an image from local disk or S3/R2 (logs errors, never crashes)."""
    if not storage_key:
        return
    settings = get_settings()
    try:
        if settings.storage_backend == "s3":
            client = _create_s3_client()
            client.delete_object(Bucket=settings.s3_bucket_name, Key=storage_key)
            return
        upload_root = Path(settings.upload_dir).resolve()
        target_path = (upload_root / storage_key).resolve()
        if str(target_path).startswith(str(upload_root)) and target_path.exists():
            target_path.unlink()
    except Exception as exc:
        logger.warning(
            "Failed to delete stored image",
            extra={"context": {"storage_key": storage_key, "error": type(exc).__name__}},
        )


async def validate_and_store_image(
    file: UploadFile,
    issue_id: uuid.UUID,
) -> Tuple[str, str, str, int, str, int, int]:
    """Validate uploaded image (size, MIME, actual decoded format) and persist safely.

    Supports both local filesystem (`STORAGE_BACKEND=local`) and private
    Cloudflare R2 / S3-compatible object storage (`STORAGE_BACKEND=s3`).
    """
    settings = get_settings()
    allowed_types = set(settings.allowed_image_type_list)

    claimed_mime = (file.content_type or "").lower().strip()
    if claimed_mime not in allowed_types:
        raise AppError(
            message=f"Unsupported file type '{claimed_mime}'. Allowed: {', '.join(sorted(allowed_types))}.",
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            code="UNSUPPORTED_FILE_TYPE",
        )

    data = await file.read(settings.max_upload_size_bytes + 1)
    if len(data) == 0:
        raise AppError(
            message="Uploaded file is empty.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="EMPTY_FILE",
        )
    if len(data) > settings.max_upload_size_bytes:
        max_mb = settings.max_upload_size_bytes / (1024 * 1024)
        raise AppError(
            message=f"File exceeds maximum allowed size of {max_mb:.1f} MB.",
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            code="FILE_TOO_LARGE",
        )

    # Verify actual image content (magic bytes / decoding), not just Content-Type header
    try:
        with Image.open(io.BytesIO(data)) as img:
            img.verify()
        with Image.open(io.BytesIO(data)) as img:
            actual_format = (img.format or "").upper()
            width, height = img.size
    except (UnidentifiedImageError, OSError, ValueError):
        raise AppError(
            message="Uploaded file is not a valid image.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="INVALID_IMAGE",
        )

    actual_mime = FORMAT_TO_MIME.get(actual_format)
    if not actual_mime or actual_mime not in allowed_types:
        raise AppError(
            message="Image content format does not match allowed image types.",
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            code="INVALID_IMAGE_FORMAT",
        )

    sha256_hex = hashlib.sha256(data).hexdigest()
    ext = MIME_TO_EXT[actual_mime]
    safe_original = Path(file.filename or f"upload{ext}").name[:255]
    storage_key = f"issues/{issue_id}/{uuid.uuid4().hex}{ext}"

    if settings.storage_backend == "s3":
        _store_bytes_s3(storage_key, data, actual_mime)
    else:
        _store_bytes_local(storage_key, data)

    return safe_original, storage_key, actual_mime, len(data), sha256_hex, width, height
