from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict

EvidenceCategoryLiteral = Literal[
    "whatsapp_chat",
    "sms",
    "email",
    "screenshot",
    "payment_receipt",
    "bank_statement",
    "pdf_document",
    "structured_csv",
    "other",
]


class EvidenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID
    original_filename: str
    file_extension: str
    mime_type: str
    byte_size: int
    sha256_hash: str
    evidence_category: str
    processing_status: str
    ocr_status: str
    extracted_text: str | None = None
    page_count: int | None
    metadata_json: dict[str, Any]
    uploaded_at: datetime
    processed_at: datetime | None


class EvidenceListResponse(BaseModel):
    items: list[EvidenceResponse]


class ReprocessRequest(BaseModel):
    use_ai: bool = False
