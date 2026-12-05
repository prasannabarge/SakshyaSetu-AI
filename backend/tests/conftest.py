from __future__ import annotations

import os
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("APP_SECRET_KEY", "test-secret-key-at-least-32-characters-long")
os.environ.setdefault("DATABASE_URL", "sqlite:///./pytest_bootstrap.db")
os.environ.setdefault("USE_LOCAL_PRIVATE_STORAGE", "true")

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core.config import get_settings  # noqa: E402
from app.db.session import Base, get_engine, reset_db_engine  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture()
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    db_path = tmp_path / "test_sakshyasetu.db"
    storage_dir = tmp_path / "private_storage"
    temp_dir = tmp_path / "tmp"
    storage_dir.mkdir(parents=True, exist_ok=True)
    temp_dir.mkdir(parents=True, exist_ok=True)

    monkeypatch.setenv("APP_ENV", "test")
    monkeypatch.setenv("APP_SECRET_KEY", "test-secret-key-at-least-32-characters-long")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_path.as_posix()}")
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_ANON_KEY", "test-anon-key")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "test-service-role-key")
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "test-jwt-secret-minimum-32-characters-long")
    monkeypatch.setenv("USE_LOCAL_PRIVATE_STORAGE", "true")
    monkeypatch.setenv("LOCAL_STORAGE_DIR", storage_dir.as_posix())
    monkeypatch.setenv("TEMP_UPLOAD_DIR", temp_dir.as_posix())
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173")
    monkeypatch.setenv("GEMINI_API_KEY", "")

    get_settings.cache_clear()
    reset_db_engine()

    engine = get_engine()
    Base.metadata.create_all(bind=engine)
    yield tmp_path

    reset_db_engine()
    get_settings.cache_clear()


@pytest.fixture()
def client(isolated_env: Path) -> TestClient:
    app = create_app()
    return TestClient(app)


def make_test_jwt(
    user_id: uuid.UUID | None = None,
    email: str = "investigator@example.org",
    expired: bool = False,
) -> tuple[uuid.UUID, str]:
    uid = user_id or uuid.uuid4()
    now = datetime.now(UTC)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(hours=1)
    payload = {
        "sub": str(uid),
        "email": email,
        "aud": "authenticated",
        "exp": int(exp.timestamp()),
        "user_metadata": {"full_name": "Synthetic Investigator"},
    }
    token = jwt.encode(
        payload,
        "test-jwt-secret-minimum-32-characters-long",
        algorithm="HS256",
    )
    return uid, token
