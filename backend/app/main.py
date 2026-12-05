from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import get_settings, normalize_cors_origin
from app.core.exceptions import SakshyaSetuError
from app.core.logging import configure_logging, get_logger
from app.middleware.rate_limit import SlidingWindowRateLimiter

logger = get_logger("main")


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging("INFO" if settings.APP_ENV == "production" else "DEBUG")

    app = FastAPI(
        title="SakshyaSetu API",
        description="AI-Powered Cyber Fraud Evidence Intelligence & Investigation Support API",
        version="0.1.0",
        docs_url="/api/docs" if settings.APP_ENV != "production" else None,
        redoc_url=None,
    )

    allowed_origins = set(settings.cors_origin_list)

    # Add CORSMiddleware before outer origin-normalization middleware so inbound
    # Origin headers are normalized before CORS checks execute.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(allowed_origins),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
    )

    app.add_middleware(
        SlidingWindowRateLimiter,
        max_requests_per_minute=settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
    )

    @app.middleware("http")
    async def normalize_origin_and_security_headers(request: Request, call_next):
        raw_origin = request.headers.get("origin")
        if raw_origin:
            normalized_origin = (
                normalize_cors_origin(raw_origin) if raw_origin.startswith("http") else ""
            )
            if normalized_origin and normalized_origin != raw_origin:
                headers = list(request.scope["headers"])
                updated = [
                    (k, normalized_origin.encode("latin-1") if k.lower() == b"origin" else v)
                    for k, v in headers
                ]
                request.scope["headers"] = updated

        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
        )
        return response

    app.include_router(api_router)

    @app.exception_handler(SakshyaSetuError)
    async def sakshyasetu_error_handler(_request: Request, exc: SakshyaSetuError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                }
            },
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(_request: Request, _exc: Exception) -> JSONResponse:
        logger.error("Unhandled application error")
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "internal_server_error",
                    "message": "An unexpected internal error occurred.",
                    "details": {},
                }
            },
        )

    @app.get("/api/v1/health", tags=["system"])
    def health_check() -> dict[str, object]:
        return {
            "status": "ok",
            "service": settings.APP_NAME,
            "environment": settings.APP_ENV,
            "ai_configured": bool(settings.GEMINI_API_KEY.strip()),
            "storage_mode": "local_private" if settings.USE_LOCAL_PRIVATE_STORAGE else "supabase",
        }

    return app


app = create_app()
