from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

VerificationStatusLiteral = Literal["pending", "verified", "needs_review", "rejected"]
ResolutionStatusLiteral = Literal[
    "standalone", "resolved_primary", "resolved_duplicate", "candidate_duplicate"
]


class EntityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID
    evidence_id: uuid.UUID
    evidence_filename: str | None = None
    entity_type: str
    raw_value: str
    normalized_value: str
    display_label: str
    source_reference: str
    source_snippet: str
    extraction_method: str
    validation_status: str
    confidence_basis: str
    model_confidence_label: str
    human_verification_status: str
    resolution_group_id: uuid.UUID | None
    resolution_status: str
    resolution_reason: str | None
    created_at: datetime
    updated_at: datetime


class EntityListResponse(BaseModel):
    items: list[EntityResponse]


class EntityUpdateRequest(BaseModel):
    human_verification_status: VerificationStatusLiteral | None = None
    resolution_status: ResolutionStatusLiteral | None = None
    resolution_reason: str | None = Field(default=None, max_length=500)


class EntityResolveRequest(BaseModel):
    primary_entity_id: uuid.UUID
    duplicate_entity_ids: list[uuid.UUID] = Field(..., min_length=1, max_length=50)
    action: Literal["merge", "keep_separate"]
    reason: str = Field(..., min_length=3, max_length=500)


class TimelineEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID
    evidence_id: uuid.UUID
    evidence_filename: str | None = None
    event_type: str
    title: str
    description: str
    event_timestamp: datetime | None
    raw_timestamp_text: str | None
    timestamp_precision: str
    timestamp_source: str
    timezone_note: str | None
    has_ambiguity: bool
    ambiguity_note: str | None
    source_reference: str
    confidence_basis: str
    verification_status: str
    sort_order: int


class TimelineListResponse(BaseModel):
    items: list[TimelineEventResponse]


class TimelineEventUpdateRequest(BaseModel):
    verification_status: VerificationStatusLiteral


class GraphNodePayload(BaseModel):
    id: str
    node_type: str
    label: str
    subtitle: str | None = None
    verification_status: str | None = None
    evidence_id: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class GraphEdgePayload(BaseModel):
    id: str
    source: str
    target: str
    relationship_type: str
    evidence_id: str
    evidence_filename: str | None = None
    source_reference: str
    supporting_basis: str
    confidence_basis: str
    verification_status: str


class CaseGraphResponse(BaseModel):
    nodes: list[GraphNodePayload]
    edges: list[GraphEdgePayload]
    summary: dict[str, int]
