from __future__ import annotations

from typing import Any


class SakshyaSetuError(Exception):
    """Base structured application error without leaking internal trace details."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "application_error",
        status_code: int = 400,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details or {}


class AuthenticationError(SakshyaSetuError):
    def __init__(
        self, message: str = "Authentication required", code: str = "unauthorized"
    ) -> None:
        super().__init__(message, code=code, status_code=401)


class AuthenticationServiceError(SakshyaSetuError):
    def __init__(
        self,
        message: str = "Authentication verification service is temporarily unavailable",
        code: str = "auth_service_unavailable",
    ) -> None:
        super().__init__(message, code=code, status_code=503)


class AuthorizationError(SakshyaSetuError):
    def __init__(
        self, message: str = "You do not have access to this resource", code: str = "forbidden"
    ) -> None:
        super().__init__(message, code=code, status_code=403)


class NotFoundError(SakshyaSetuError):
    def __init__(self, resource: str = "Resource") -> None:
        super().__init__(f"{resource} not found", code="not_found", status_code=404)


class ValidationError(SakshyaSetuError):
    def __init__(self, message: str, code: str = "validation_error") -> None:
        super().__init__(message, code=code, status_code=422)


class StorageError(SakshyaSetuError):
    def __init__(self, message: str = "Storage operation failed") -> None:
        super().__init__(message, code="storage_error", status_code=502)


class ExternalAIError(SakshyaSetuError):
    def __init__(
        self, message: str = "External AI service unavailable", code: str = "ai_error"
    ) -> None:
        super().__init__(message, code=code, status_code=503)
