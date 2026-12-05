from __future__ import annotations

from pathlib import Path
from typing import Protocol

import httpx

from app.core.config import Settings, sanitize_bucket_name
from app.core.exceptions import StorageError


def sanitize_object_key(raw_key: str) -> str:
    """Normalize storage keys and reject traversal segments or invalid characters."""
    cleaned = raw_key.strip().replace("\\", "/").lstrip("/")
    if not cleaned or "\x00" in cleaned:
        raise StorageError("Invalid storage object key")
    parts = [part for part in cleaned.split("/") if part]
    if any(part in {".", ".."} for part in parts):
        raise StorageError("Path traversal detected in storage key")
    return "/".join(parts)


class PrivateStorageBackend(Protocol):
    provider_name: str

    def put_bytes(self, object_key: str, content: bytes, content_type: str) -> None: ...
    def get_bytes(self, object_key: str) -> bytes: ...
    def delete_object(self, object_key: str) -> None: ...


class LocalPrivateStorageBackend:
    """Private filesystem storage strictly confined to LOCAL_STORAGE_DIR for dev/test."""

    provider_name = "local_private"

    def __init__(self, base_dir: Path) -> None:
        self.base_dir = base_dir.resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _resolve_key(self, object_key: str) -> Path:
        safe_key = sanitize_object_key(object_key)
        target = (self.base_dir / safe_key).resolve()
        if not target.is_relative_to(self.base_dir):
            raise StorageError("Resolved storage path escapes private root")
        return target

    def put_bytes(self, object_key: str, content: bytes, content_type: str) -> None:
        _ = content_type
        target = self._resolve_key(object_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)

    def get_bytes(self, object_key: str) -> bytes:
        target = self._resolve_key(object_key)
        if not target.exists():
            raise StorageError("Evidence file object not found in private storage")
        return target.read_bytes()

    def delete_object(self, object_key: str) -> None:
        target = self._resolve_key(object_key)
        if target.exists():
            target.unlink()


class SupabaseStorageBackend:
    """Private Supabase Storage bucket client using server-side service role key."""

    provider_name = "supabase"

    def __init__(self, supabase_url: str, service_role_key: str, bucket_name: str) -> None:
        self.base_url = supabase_url.rstrip("/")
        self.service_role_key = service_role_key
        self.bucket = sanitize_bucket_name(bucket_name)

    def _headers(self, content_type: str | None = None) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.service_role_key}",
            "apikey": self.service_role_key,
        }
        if content_type:
            headers["Content-Type"] = content_type
        return headers

    def _object_url(self, object_key: str) -> str:
        safe_key = sanitize_object_key(object_key)
        return f"{self.base_url}/storage/v1/object/{self.bucket}/{safe_key}"

    def put_bytes(self, object_key: str, content: bytes, content_type: str) -> None:
        url = self._object_url(object_key)
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(
                url,
                content=content,
                headers={**self._headers(content_type), "x-upsert": "true"},
            )
        if resp.status_code not in {200, 201}:
            raise StorageError("Unable to store object in private Supabase bucket")

    def get_bytes(self, object_key: str) -> bytes:
        url = self._object_url(object_key)
        with httpx.Client(timeout=30.0) as client:
            resp = client.get(url, headers=self._headers())
        if resp.status_code != 200:
            raise StorageError("Unable to retrieve object from private Supabase bucket")
        return resp.content

    def delete_object(self, object_key: str) -> None:
        safe_key = sanitize_object_key(object_key)
        url = f"{self.base_url}/storage/v1/object/{self.bucket}"
        with httpx.Client(timeout=30.0) as client:
            resp = client.request(
                "DELETE",
                url,
                json={"prefixes": [safe_key]},
                headers=self._headers("application/json"),
            )
        if resp.status_code not in {200, 204, 404}:
            raise StorageError("Unable to delete object from private Supabase bucket")


def get_storage_backend(settings: Settings) -> PrivateStorageBackend:
    if settings.USE_LOCAL_PRIVATE_STORAGE:
        return LocalPrivateStorageBackend(settings.local_storage_path)
    return SupabaseStorageBackend(
        supabase_url=settings.SUPABASE_URL,
        service_role_key=settings.SUPABASE_SERVICE_ROLE_KEY,
        bucket_name=settings.SUPABASE_STORAGE_BUCKET,
    )
