from __future__ import annotations

import json
from typing import Literal

from google import genai
from google.genai import types
from pydantic import BaseModel, Field, ValidationError

from app.core.config import Settings
from app.core.logging import get_logger

logger = get_logger("ai.gemini")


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
    if not settings.GEMINI_API_KEY.strip():
        return GeminiResult(
            status="unavailable",
            error_code="missing_gemini_api_key",
            error_message="GEMINI_API_KEY is not configured on the backend server.",
        )

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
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
            model=settings.GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=_SYSTEM_PROMPT,
                response_mime_type="application/json",
                response_schema=GeminiExtractionResponse,
                temperature=0.0,
            ),
        )
        print("Actual Gemini Model:", getattr(response, "model_version", "Not provided"))
        raw_json = response.text or ""
        parsed = GeminiExtractionResponse.model_validate(json.loads(raw_json))
        logger.info(
            "Gemini structured extraction completed",
            extra={"meta": {"entity_count": len(parsed.entities)}},
        )
        return GeminiResult(status="completed", payload=parsed)
    except (ValidationError, json.JSONDecodeError):
        logger.warning("Gemini response failed schema validation")
        return GeminiResult(
            status="failed",
            error_code="invalid_ai_schema",
            error_message="AI output failed strict JSON schema validation.",
        )
    except Exception:
        logger.warning("Gemini request failed safely")
        return GeminiResult(
            status="failed",
            error_code="ai_provider_error",
            error_message="External Gemini API call could not be completed.",
        )
