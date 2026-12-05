from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core.config import (
    Settings,
    extract_root_origin,
    normalize_cors_origin,
    sanitize_bucket_name,
)


def test_extract_root_origin_strips_subpaths_and_slashes() -> None:
    assert extract_root_origin("https://abc.supabase.co/rest/v1/") == "https://abc.supabase.co"
    assert extract_root_origin("  http://localhost:8000/api/v1/  ") == "http://localhost:8000"


def test_normalize_cors_origin_strips_trailing_slash() -> None:
    assert normalize_cors_origin("https://app.sakshyasetu.example/") == "https://app.sakshyasetu.example"
    assert normalize_cors_origin("http://localhost:5173///") == "http://localhost:5173"


def test_sanitize_bucket_name() -> None:
    assert sanitize_bucket_name(" /evidence-files/ ") == "evidence-files"
    with pytest.raises(ValueError):
        sanitize_bucket_name("../bad")


def test_production_requires_supabase_and_postgres() -> None:
    with pytest.raises(ValidationError):
        Settings(
            APP_ENV="production",
            APP_SECRET_KEY="x" * 32,
            DATABASE_URL="sqlite:///./local.db",
            USE_LOCAL_PRIVATE_STORAGE=False,
        )
