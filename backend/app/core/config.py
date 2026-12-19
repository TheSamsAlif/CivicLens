from functools import lru_cache
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "CivicLens API"
    app_env: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"

    # Required secrets and database URL — supplied via environment variables / .env
    database_url: str = Field(
        default="",
        description="PostgreSQL + PostGIS SQLAlchemy connection URL",
    )
    secret_key: str = Field(
        default="",
        description="JWT signing secret; must be provided via environment variable",
    )

    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7
    cookie_secure: bool = True
    cookie_samesite: str = "lax"
    access_cookie_name: str = "civiclens_access_token"

    cors_origins: str = "http://localhost:3000"

    # File Uploads & Persistent Object Storage (local for dev, s3/r2 for production)
    storage_backend: str = "local"  # "local" or "s3"
    upload_dir: str = "./uploads"
    max_upload_size_bytes: int = 10 * 1024 * 1024  # 10 MB
    allowed_image_types: str = "image/jpeg,image/png,image/webp"

    # S3-compatible / Cloudflare R2 settings (used when STORAGE_BACKEND=s3)
    s3_endpoint_url: str = ""
    s3_bucket_name: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_region: str = "auto"
    s3_signed_url_expire_seconds: int = 300

    # AI Inference Configuration (no fake models; leave AI_MODEL_PATH empty until trained weights exist)
    ai_model_path: str = ""
    ai_model_name: str = "civiclens-yolo-unconfigured"
    ai_model_version: str = "untrained"
    ai_confidence_high: float = 0.75
    ai_confidence_medium: float = 0.45
    ai_max_image_dim: int = 1280
    ai_auto_run_on_upload: bool = True

    bootstrap_admin_email: str = ""
    bootstrap_admin_password: str = ""

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def allowed_image_type_list(self) -> List[str]:
        return [t.strip().lower() for t in self.allowed_image_types.split(",") if t.strip()]

    @field_validator("cookie_samesite")
    @classmethod
    def validate_samesite(cls, value: str) -> str:
        lower = value.lower()
        if lower not in {"lax", "strict", "none"}:
            raise ValueError("COOKIE_SAMESITE must be one of: lax, strict, none")
        return lower

    @field_validator("storage_backend")
    @classmethod
    def validate_storage_backend(cls, value: str) -> str:
        lower = value.strip().lower()
        if lower not in {"local", "s3"}:
            raise ValueError("STORAGE_BACKEND must be one of: local, s3")
        return lower

    def require_runtime_secrets(self) -> None:
        if not self.database_url:
            raise RuntimeError("DATABASE_URL environment variable is required.")
        if not self.secret_key or len(self.secret_key) < 32:
            raise RuntimeError(
                "SECRET_KEY environment variable must be set and at least 32 characters long."
            )
        if self.storage_backend == "s3":
            missing = [
                name
                for name, val in (
                    ("S3_BUCKET_NAME", self.s3_bucket_name),
                    ("S3_ACCESS_KEY_ID", self.s3_access_key_id),
                    ("S3_SECRET_ACCESS_KEY", self.s3_secret_access_key),
                )
                if not val
            ]
            if missing:
                raise RuntimeError(
                    f"Missing required S3/R2 storage environment variables: {', '.join(missing)}"
                )


@lru_cache
def get_settings() -> Settings:
    return Settings()
