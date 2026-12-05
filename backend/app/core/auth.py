from __future__ import annotations

import json
import time
import uuid
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Any
from urllib.parse import urlsplit

import httpx
import jwt
from fastapi import Depends, Header
from jwt import (
    PyJWKClient,
    PyJWKClientConnectionError,
    PyJWKClientError,
    PyJWKSetError,
    PyJWTError,
)
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.exceptions import AuthenticationError, AuthenticationServiceError
from app.core.logging import get_logger
from app.db.session import get_db
from app.models.entities import UserProfile

logger = get_logger("auth")

JWKS_FETCH_TIMEOUT_SECONDS = 10.0
JWKS_CACHE_TTL_SECONDS = 300.0
JWKS_REFRESH_COOLDOWN_SECONDS = 30.0
ASYMMETRIC_ALGORITHMS = frozenset({"RS256", "ES256", "EdDSA"})


class _JWKSPayloadError(PyJWKClientError):
    """Raised when a JWKS endpoint returns empty, non-JSON, or malformed keyset data."""


class _SupabaseJWKClient(PyJWKClient):
    """PyJWKClient using bounded httpx requests and strict JSON payload validation."""

    def fetch_data(self) -> dict[str, Any]:
        try:
            with httpx.Client(
                timeout=self.timeout,
                follow_redirects=False,
                headers=self.headers,
            ) as client:
                response = client.get(self.uri)
        except httpx.HTTPError as exc:
            raise PyJWKClientConnectionError(
                f"JWKS request failed ({type(exc).__name__})"
            ) from exc

        if response.is_redirect or response.status_code != 200:
            raise PyJWKClientConnectionError(
                f"JWKS endpoint returned HTTP {response.status_code}"
            )

        if not response.text.strip():
            raise _JWKSPayloadError("JWKS endpoint returned an empty response")

        try:
            payload = response.json()
        except ValueError as exc:
            raise _JWKSPayloadError("JWKS endpoint returned non-JSON response") from exc

        if not isinstance(payload, dict) or not isinstance(payload.get("keys"), list):
            raise _JWKSPayloadError("JWKS endpoint response is missing a 'keys' list")

        if not payload["keys"]:
            raise _JWKSPayloadError("JWKS endpoint returned an empty key list")

        if self.jwk_set_cache is not None:
            self.jwk_set_cache.put(payload)
        self._last_successful_fetch = time.monotonic()
        return payload


@dataclass(frozen=True)
class AuthenticatedUser:
    id: uuid.UUID
    email: str
    full_name: str | None = None


@lru_cache(maxsize=4)
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return _SupabaseJWKClient(
        jwks_url,
        cache_keys=False,
        cache_jwk_set=True,
        lifespan=JWKS_CACHE_TTL_SECONDS,
        headers={"Accept": "application/json"},
        timeout=JWKS_FETCH_TIMEOUT_SECONDS,
        cooldown_duration=JWKS_REFRESH_COOLDOWN_SECONDS,
    )


def _is_jwks_client_unavailable_error(exc: PyJWKClientError) -> bool:
    if isinstance(exc, (_JWKSPayloadError, PyJWKClientConnectionError)):
        return True
    message = str(exc).lower()
    return (
        "did not return a json object" in message
        or "did not contain any signing keys" in message
    )


def decode_supabase_jwt(token: str, settings: Settings) -> dict:
    try:
        header = jwt.get_unverified_header(token)
    except PyJWTError as exc:
        raise AuthenticationError("Malformed authentication token") from exc

    alg = str(header.get("alg", ""))
    if not alg or alg.lower() == "none":
        raise AuthenticationError("Unsupported token signature algorithm")

    options = {"require": ["sub", "exp"]}

    if alg.startswith("HS") and settings.SUPABASE_JWT_SECRET:
        try:
            return jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=[alg],
                audience="authenticated",
                options=options,
            )
        except PyJWTError as exc:
            raise AuthenticationError("Invalid or expired authentication token") from exc

    if alg in ASYMMETRIC_ALGORITHMS and settings.SUPABASE_URL:
        kid = header.get("kid")
        if not isinstance(kid, str) or not kid.strip():
            raise AuthenticationError("Authentication token header missing key identifier")

        jwks_url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        jwks_host = urlsplit(jwks_url).netloc
        try:
            signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
        except (
            PyJWKClientError,
            PyJWKSetError,
            json.JSONDecodeError,
            OSError,
        ) as exc:
            if isinstance(exc, PyJWKClientError) and not _is_jwks_client_unavailable_error(exc):
                raise AuthenticationError("Invalid or expired authentication token") from exc
            logger.warning(
                "Supabase JWKS verification unavailable",
                extra={
                    "meta": {
                        "jwks_host": jwks_host,
                        "error_type": type(exc).__name__,
                        "reason": str(exc),
                    }
                },
            )
            raise AuthenticationServiceError(
                "Authentication verification service is temporarily unavailable"
            ) from exc
        except PyJWTError as exc:
            raise AuthenticationError("Invalid or expired authentication token") from exc

        try:
            return jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience="authenticated",
                options=options,
            )
        except PyJWTError as exc:
            raise AuthenticationError("Invalid or expired authentication token") from exc

    raise AuthenticationError("Authentication verifier is not configured for token algorithm")


def get_current_user(
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthenticatedUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise AuthenticationError("Missing Bearer authorization token")

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise AuthenticationError("Empty Bearer authorization token")

    claims = decode_supabase_jwt(token, settings)
    raw_sub = claims.get("sub")
    if not raw_sub:
        raise AuthenticationError("Token missing subject claim")

    try:
        user_uuid = uuid.UUID(str(raw_sub))
    except ValueError as exc:
        raise AuthenticationError("Token subject is not a valid UUID") from exc

    email = str(claims.get("email") or "")
    user_meta = claims.get("user_metadata") or {}
    full_name = user_meta.get("full_name") if isinstance(user_meta, dict) else None

    profile = db.get(UserProfile, user_uuid)
    if profile is None:
        profile = UserProfile(
            id=user_uuid,
            email=email or f"{user_uuid}@unknown.local",
            full_name=str(full_name) if full_name else None,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)

    return AuthenticatedUser(
        id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
    )
