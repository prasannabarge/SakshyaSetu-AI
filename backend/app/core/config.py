from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def extract_root_origin(raw_url: str) -> str:
    """Strictly extract scheme://netloc root origin, stripping subpaths and trailing slashes."""
    trimmed = raw_url.strip()
    if not trimmed:
        return ""
    parsed = urlsplit(trimmed)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("URL must include a valid http or https scheme and host")
    return f"{parsed.scheme.lower()}://{parsed.netloc}"


def normalize_cors_origin(raw_origin: str) -> str:
    """Normalize CORS origin string by trimming whitespace and trailing slashes."""
    cleaned = raw_origin.strip().rstrip("/")
    if not cleaned:
        return ""
    parsed = urlsplit(cleaned)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("CORS origin must be a valid http or https origin")
    return f"{parsed.scheme.lower()}://{parsed.netloc}"


def sanitize_bucket_name(raw_bucket: str) -> str:
    """Strip whitespace and leading/trailing slashes from bucket identifiers."""
    cleaned = raw_bucket.strip().strip("/")
    if not cleaned or "/" in cleaned or ".." in cleaned:
        raise ValueError("Storage bucket name must be a single valid bucket identifier")
    return cleaned


class Settings(BaseSettings):
    """Application settings validated strictly at startup."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    APP_ENV: Literal["development", "test", "production"] = "development"
    APP_NAME: str = "SakshyaSetu"
    APP_SECRET_KEY: str = Field(..., min_length=32)

    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "http://localhost:8000"
    CORS_ORIGINS: str = "http://localhost:5173"

    DATABASE_URL: str = Field(..., min_length=1)

    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_JWT_SECRET: str = ""
    SUPABASE_STORAGE_BUCKET: str = "evidence-files"

    USE_LOCAL_PRIVATE_STORAGE: bool = False
    LOCAL_STORAGE_DIR: str = "./private_storage"

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    MAX_UPLOAD_SIZE_MB: int = Field(default=20, ge=1, le=100)
    TEMP_UPLOAD_DIR: str = "./tmp"
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = Field(default=120, ge=10, le=2000)

    @field_validator("FRONTEND_URL", "BACKEND_URL")
    @classmethod
    def _validate_base_urls(cls, value: str) -> str:
        return extract_root_origin(value)

    @field_validator("SUPABASE_URL")
    @classmethod
    def _validate_supabase_url(cls, value: str) -> str:
        if not value.strip():
            return ""
        return extract_root_origin(value)

    @field_validator("SUPABASE_STORAGE_BUCKET")
    @classmethod
    def _validate_bucket(cls, value: str) -> str:
        return sanitize_bucket_name(value)

    @model_validator(mode="after")
    def _validate_environment_invariants(self) -> Settings:
        if self.APP_ENV == "production":
            missing: list[str] = []
            if not self.SUPABASE_URL:
                missing.append("SUPABASE_URL")
            if not self.SUPABASE_ANON_KEY:
                missing.append("SUPABASE_ANON_KEY")
            if not self.SUPABASE_SERVICE_ROLE_KEY:
                missing.append("SUPABASE_SERVICE_ROLE_KEY")
            if self.USE_LOCAL_PRIVATE_STORAGE:
                raise ValueError("USE_LOCAL_PRIVATE_STORAGE cannot be enabled in production")
            if self.DATABASE_URL.startswith("sqlite"):
                raise ValueError("SQLite is not permitted in production; configure PostgreSQL")
            if missing:
                raise ValueError(
                    f"Missing required production configuration variables: {', '.join(missing)}"
                )
        elif not self.USE_LOCAL_PRIVATE_STORAGE and not (
            self.SUPABASE_URL and self.SUPABASE_SERVICE_ROLE_KEY
        ):
            raise ValueError(
                "Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or set "
                "USE_LOCAL_PRIVATE_STORAGE=true for local development/testing."
            )

        if self.APP_ENV in {"development", "production"} and self.APP_SECRET_KEY.startswith(
            "replace-with-"
        ):
            raise ValueError("APP_SECRET_KEY must be replaced with a secure random value")

        return self

    @property
    def cors_origin_list(self) -> list[str]:
        origins: list[str] = []
        for item in self.CORS_ORIGINS.split(","):
            normalized = normalize_cors_origin(item)
            if normalized and normalized not in origins:
                origins.append(normalized)
        if self.FRONTEND_URL and self.FRONTEND_URL not in origins:
            origins.append(self.FRONTEND_URL)
        return origins

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @property
    def local_storage_path(self) -> Path:
        return Path(self.LOCAL_STORAGE_DIR).resolve()

    @property
    def temp_upload_path(self) -> Path:
        return Path(self.TEMP_UPLOAD_DIR).resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings, raising a clear error if invalid."""
    return Settings()
