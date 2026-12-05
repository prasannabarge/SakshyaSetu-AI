from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class IntegrityVerificationDetail(BaseModel):
    id: uuid.UUID
    verified_sha256: str
    verification_status: str
    checked_at: datetime
    notes: str | None


class IntegrityItemResponse(BaseModel):
    evidence_id: uuid.UUID
    original_filename: str
    mime_type: str
    byte_size: int
    recorded_sha256: str
    uploaded_at: datetime
    latest_verification: IntegrityVerificationDetail | None = None


class IntegrityListResponse(BaseModel):
    items: list[IntegrityItemResponse]


class ReportCreateRequest(BaseModel):
    report_title: str | None = Field(default=None, max_length=200)


class GeneratedReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID
    report_title: str
    sha256_hash: str
    byte_size: int
    summary_json: dict[str, Any]
    created_at: datetime


class ReportListResponse(BaseModel):
    items: list[GeneratedReportResponse]
