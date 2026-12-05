from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

IncidentTypeLiteral = Literal[
    "upi_fraud",
    "phishing",
    "impersonation",
    "investment_scam",
    "job_scam",
    "bank_fraud",
    "other",
]
CaseStatusLiteral = Literal["open", "in_review", "archived", "closed"]
RetentionPolicyLiteral = Literal["standard_90d", "extended_365d", "manual_delete"]


class CaseCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    incident_type: IncidentTypeLiteral
    description: str | None = Field(default=None, max_length=4000)
    retention_policy: RetentionPolicyLiteral = "standard_90d"
    ai_processing_enabled: bool = False


class CaseUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=200)
    incident_type: IncidentTypeLiteral | None = None
    description: str | None = Field(default=None, max_length=4000)
    status: CaseStatusLiteral | None = None
    retention_policy: RetentionPolicyLiteral | None = None
    ai_processing_enabled: bool | None = None


class CaseDeleteRequest(BaseModel):
    confirm_case_number: str = Field(..., min_length=3, max_length=32)


class CaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_number: str
    title: str
    incident_type: str
    description: str | None
    status: str
    retention_policy: str
    ai_processing_enabled: bool
    evidence_count: int = 0
    entity_count: int = 0
    created_at: datetime
    updated_at: datetime


class CaseListResponse(BaseModel):
    items: list[CaseResponse]


class AuditEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID | None
    action: str
    resource_type: str
    resource_id: str
    details_json: dict
    created_at: datetime


class AuditListResponse(BaseModel):
    items: list[AuditEventResponse]
