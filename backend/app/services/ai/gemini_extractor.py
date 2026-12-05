from __future__ import annotations

import json
import re
from typing import Literal

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, Field, ValidationError

from app.core.config import Settings
from app.core.logging import get_logger

logger = get_logger("ai.gemini")

_GOOGLE_API_KEY_PATTERN = re.compile(r"AIza[0-9A-Za-z_-]{8,}")
_BEARER_PATTERN = re.compile(r"Bearer\s+\S+", re.IGNORECASE)
_JWT_PATTERN = re.compile(r"eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]*")
_HEADER_OR_PARAM_SECRET_PATTERN = re.compile(
    r"(x-goog-api-key|authorization|api_key|apikey|key|token)\s*([:=])\s*[^\s,;\"'&]+",
    re.IGNORECASE,
)


def _sanitize_error_message(
    raw_message: str | None,
    *,
    api_key: str,
    evidence_text: str,
) -> str:
    """Strip credentials, tokens, headers, and evidence snippets from provider messages."""
    cleaned = (raw_message or "").strip()
    if not cleaned:
        return ""

    if api_key:
        cleaned = cleaned.replace(api_key, "[REDACTED]")

    cleaned = _GOOGLE_API_KEY_PATTERN.sub("[REDACTED]", cleaned)
    cleaned = _BEARER_PATTERN.sub("Bearer [REDACTED]", cleaned)
    cleaned = _JWT_PATTERN.sub("[REDACTED_TOKEN]", cleaned)
    cleaned = _HEADER_OR_PARAM_SECRET_PATTERN.sub(r"\1\2[REDACTED]", cleaned)

    bounded_evidence = evidence_text[:24000].strip()
    if len(bounded_evidence) >= 6 and bounded_evidence in cleaned:
        cleaned = cleaned.replace(bounded_evidence, "[REDACTED_EVIDENCE]")
    if bounded_evidence:
        for segment in re.split(r"[\r\n]+", bounded_evidence):
            candidate = segment.strip()
            if len(candidate) >= 10 and candidate in cleaned:
                cleaned = cleaned.replace(candidate, "[REDACTED_EVIDENCE]")

    normalized = " ".join(cleaned.split())
    if len(normalized) > 240:
        return f"{normalized[:237]}..."
    return normalized


class GeminiExtractedEntity(BaseModel):
    entity_type: Literal[
        "phone",
        "upi_id",
        "transaction_id",
        "amount",
        "url",
        "email",
        "person_name",
        "bank_account",
        "ifsc",
        "date_ref",
    ]
    raw_value: str = Field(..., min_length=1, max_length=300)
    source_snippet: str = Field(..., min_length=1, max_length=400)
    source_reference: str = Field(default="AI Document Review", max_length=120)
    model_confidence_label: Literal["high", "medium", "low"] = "medium"


class GeminiTimelineSuggestion(BaseModel):
    event_type: Literal["message", "transaction", "call_or_contact", "document_event", "other"]
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=3, max_length=500)
    raw_timestamp_text: str | None = Field(default=None, max_length=120)
    source_reference: str = Field(default="AI Document Review", max_length=120)


class GeminiExtractionResponse(BaseModel):
    ocr_transcription: str = ""
    entities: list[GeminiExtractedEntity] = Field(default_factory=list)
    timeline_events: list[GeminiTimelineSuggestion] = Field(default_factory=list)


class GeminiResult(BaseModel):
    status: Literal["completed", "unavailable", "disabled_by_policy", "failed"]
    payload: GeminiExtractionResponse | None = None
    error_code: str | None = None
    error_message: str | None = None


_SYSTEM_PROMPT = (
    "You are an evidence extraction assistant for cyber fraud investigation support. "
    "Extract ONLY factual indicators explicitly visible in the provided evidence: phone numbers, "
    "UPI IDs, transaction IDs/UTRs, monetary amounts, URLs, email addresses, bank account numbers, "
    "IFSC codes, person names/aliases, and explicit date/time strings. "
    "NEVER determine guilt, accuse anyone, or invent missing timestamps or values. "
    "Every item must quote the exact source_snippet from the evidence."
)


def _extract_provider_error_details(
    exc: genai_errors.APIError,
) -> tuple[int | None, str | None, str | None]:
    http_status = exc.code if isinstance(exc.code, int) else None
    provider_error_code = str(exc.status) if exc.status else None
    raw_message = exc.message

    details = getattr(exc, "details", None)
    if isinstance(details, dict):
        err_obj = details.get("error") if isinstance(details.get("error"), dict) else details
        if http_status is None and isinstance(err_obj.get("code"), int):
            http_status = err_obj["code"]
        if not provider_error_code and err_obj.get("status"):
            provider_error_code = str(err_obj["status"])
        if not raw_message and err_obj.get("message"):
            raw_message = str(err_obj["message"])

    return http_status, provider_error_code, raw_message or str(exc)


def _log_gemini_failure(
    *,
    model_name: str,
    exc: Exception,
    api_key: str,
    evidence_text: str,
) -> tuple[str | None, int | None, str]:
    exception_type = type(exc).__name__
    http_status: int | None = None
    provider_error_code: str | None = None
    raw_message: str | None = str(exc)

    if isinstance(exc, genai_errors.APIError):
        http_status, provider_error_code, raw_message = _extract_provider_error_details(exc)
    else:
        response_obj = getattr(exc, "response", None)
        status_code = getattr(response_obj, "status_code", None)
        if isinstance(status_code, int):
            http_status = status_code

    sanitized_message = _sanitize_error_message(
        raw_message,
        api_key=api_key,
        evidence_text=evidence_text,
    )
    logger.warning(
        "Gemini request failed safely",
        extra={
            "meta": {
                "model": model_name,
                "exception_type": exception_type,
                "http_status": http_status,
                "provider_error_code": provider_error_code,
                "sanitized_message": sanitized_message,
            }
        },
    )
    return provider_error_code, http_status, sanitized_message


def extract_with_gemini(
    *,
    settings: Settings,
    case_ai_enabled: bool,
    run_ai: bool,
    text_content: str,
    image_bytes: bytes | None = None,
    mime_type: str | None = None,
) -> GeminiResult:
    if not case_ai_enabled:
        return GeminiResult(status="disabled_by_policy")
    if not run_ai:
        return GeminiResult(status="unavailable", error_code="ai_not_requested")

    api_key = settings.GEMINI_API_KEY.strip()
    if not api_key:
        return GeminiResult(
            status="unavailable",
            error_code="missing_gemini_api_key",
            error_message="GEMINI_API_KEY is not configured on the backend server.",
        )

    model_name = settings.GEMINI_MODEL.strip()
    if not model_name:
        return GeminiResult(
            status="unavailable",
            error_code="missing_gemini_model",
            error_message="GEMINI_MODEL is not configured on the backend server.",
        )

    try:
        client = genai.Client(api_key=api_key)
        contents: list[object] = []
        if image_bytes and mime_type in {"image/jpeg", "image/png"}:
            contents.append(types.Part.from_bytes(data=image_bytes, mime_type=mime_type))
            contents.append(
                "Transcribe visible text accurately into ocr_transcription and extract structured "
                "evidence entities and timeline hints strictly grounded in the image."
            )
        else:
            bounded_text = text_content[:24000]
            contents.append(
                "Extract structured evidence entities and explicit event timestamps:\n\n"
                + bounded_text
            )

        response = client.models.generate_content(
            model=model_name,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=_SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=GeminiExtractionResponse,
                temperature=0.0,
            ),
        )
        raw_json = response.text or ""
        parsed = GeminiExtractionResponse.model_validate(json.loads(raw_json))
        logger.info(
            "Gemini structured extraction completed",
            extra={
                "meta": {
                    "model": model_name,
                    "model_version": getattr(response, "model_version", None),
                    "entity_count": len(parsed.entities),
                }
            },
        )
        return GeminiResult(status="completed", payload=parsed)
    except (ValidationError, json.JSONDecodeError) as exc:
        sanitized_message = _sanitize_error_message(
            str(exc),
            api_key=api_key,
            evidence_text=text_content,
        )
        logger.warning(
            "Gemini response failed schema validation",
            extra={
                "meta": {
                    "model": model_name,
                    "exception_type": type(exc).__name__,
                    "sanitized_message": sanitized_message,
                }
            },
        )
        return GeminiResult(
            status="failed",
            error_code="invalid_ai_schema",
            error_message="AI output failed strict JSON schema validation.",
        )
    except genai_errors.APIError as exc:
        provider_error_code, http_status, sanitized_message = _log_gemini_failure(
            model_name=model_name,
            exc=exc,
            api_key=api_key,
            evidence_text=text_content,
        )
        status_hint = (
            f"{http_status}/{provider_error_code}"
            if http_status and provider_error_code
            else str(http_status or provider_error_code or type(exc).__name__)
        )
        public_message = (
            f"External Gemini API call failed ({status_hint}): {sanitized_message}"
            if sanitized_message
            else f"External Gemini API call failed ({status_hint})."
        )
        return GeminiResult(
            status="failed",
            error_code="ai_provider_error",
            error_message=public_message[:450],
        )
    except Exception as exc:
        _log_gemini_failure(
            model_name=model_name,
            exc=exc,
            api_key=api_key,
            evidence_text=text_content,
        )
        return GeminiResult(
            status="failed",
            error_code="ai_provider_error",
            error_message=(
                f"External Gemini API call could not be completed ({type(exc).__name__})."
            ),
        )
