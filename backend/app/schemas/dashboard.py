from __future__ import annotations

from pydantic import BaseModel

from app.schemas.cases import AuditEventResponse, CaseResponse


class ProcessingBreakdownItem(BaseModel):
    status: str
    count: int


class DashboardSummaryResponse(BaseModel):
    total_cases: int
    open_cases: int
    total_evidence: int
    processed_evidence: int
    partial_or_failed_evidence: int
    total_entities: int
    pending_verifications: int
    verified_entities: int
    processing_breakdown: list[ProcessingBreakdownItem]
    recent_cases: list[CaseResponse]
    recent_activity: list[AuditEventResponse]
