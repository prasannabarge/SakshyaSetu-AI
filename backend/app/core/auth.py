from __future__ import annotations

import uuid
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated

import jwt
from fastapi import Depends, Header
from jwt import PyJWKClient, PyJWTError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.exceptions import AuthenticationError
from app.db.session import get_db
from app.models.entities import UserProfile


@dataclass(frozen=True)
class AuthenticatedUser:
    id: uuid.UUID
    email: str
    full_name: str | None = None


@lru_cache(maxsize=2)
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url, cache_keys=True)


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

    if alg in {"RS256", "ES256", "EdDSA"} and settings.SUPABASE_URL:
        jwks_url = f"{settings.SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        try:
            signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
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
