from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.exceptions import NotFoundError, ValidationError
from app.db.session import get_db
from app.models.entities import EvidenceFile, ExtractedEntity, TimelineEvent
from app.repositories.audit_repo import record_audit_event
from app.repositories.case_repo import get_owned_case
from app.schemas.intelligence import (
    CaseGraphResponse,
    EntityListResponse,
    EntityResolveRequest,
    EntityResponse,
    EntityUpdateRequest,
    TimelineEventResponse,
    TimelineEventUpdateRequest,
    TimelineListResponse,
)
from app.services.correlation.intelligence_service import (
    build_case_graph_payload,
    list_ordered_timeline,
    rebuild_case_relationships,
    run_entity_resolution,
)

router = APIRouter(prefix="/cases/{case_id}", tags=["intelligence"])

CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]
DbSession = Annotated[Session, Depends(get_db)]


@router.get("/entities", response_model=EntityListResponse)
def list_entities(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
    entity_type: str | None = Query(default=None),
    verification_status: str | None = Query(default=None),
    evidence_id: Annotated[uuid.UUID | None, Query()] = None,
    resolution_status: str | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
) -> EntityListResponse:
    case = get_owned_case(db, case_id, current_user.id)
    stmt = (
        select(ExtractedEntity, EvidenceFile.original_filename)
        .join(EvidenceFile, ExtractedEntity.evidence_id == EvidenceFile.id)
        .where(ExtractedEntity.case_id == case.id)
    )
    if entity_type:
        stmt = stmt.where(ExtractedEntity.entity_type == entity_type)
    if verification_status:
        stmt = stmt.where(ExtractedEntity.human_verification_status == verification_status)
    if evidence_id:
        stmt = stmt.where(ExtractedEntity.evidence_id == evidence_id)
    if resolution_status:
        stmt = stmt.where(ExtractedEntity.resolution_status == resolution_status)
    if search:
        pat = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                ExtractedEntity.raw_value.ilike(pat),
                ExtractedEntity.normalized_value.ilike(pat),
                ExtractedEntity.display_label.ilike(pat),
            )
        )

    stmt = stmt.order_by(ExtractedEntity.created_at.desc()).limit(500)
    rows = db.execute(stmt).all()
    items = []
    for ent, filename in rows:
        item = EntityResponse.model_validate(ent)
        item.evidence_filename = filename
        items.append(item)
    return EntityListResponse(items=items)


@router.patch("/entities/{entity_id}", response_model=EntityResponse)
def update_entity(
    case_id: uuid.UUID,
    entity_id: uuid.UUID,
    payload: EntityUpdateRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> EntityResponse:
    case = get_owned_case(db, case_id, current_user.id)
    entity = db.get(ExtractedEntity, entity_id)
    if entity is None or entity.case_id != case.id:
        raise NotFoundError("Extracted entity")

    if payload.human_verification_status is not None:
        entity.human_verification_status = payload.human_verification_status
    if payload.resolution_status is not None:
        entity.resolution_status = payload.resolution_status
    if payload.resolution_reason is not None:
        entity.resolution_reason = payload.resolution_reason.strip()

    record_audit_event(
        db,
        user_id=current_user.id,
        case_id=case.id,
        action="entity.verify",
        resource_type="extracted_entity",
        resource_id=str(entity.id),
        details={"verification_status": entity.human_verification_status},
    )
    rebuild_case_relationships(db, case.id, current_user.id)
    db.commit()
    db.refresh(entity)
    return EntityResponse.model_validate(entity)


@router.post("/entities/resolve")
def resolve_entities(
    case_id: uuid.UUID,
    payload: EntityResolveRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> dict[str, str]:
    case = get_owned_case(db, case_id, current_user.id)
    primary = db.get(ExtractedEntity, payload.primary_entity_id)
    if primary is None or primary.case_id != case.id:
        raise NotFoundError("Primary entity")

    duplicates = list(
        db.scalars(
            select(ExtractedEntity).where(
                ExtractedEntity.case_id == case.id,
                ExtractedEntity.id.in_(payload.duplicate_entity_ids),
            )
        ).all()
    )
    if len(duplicates) != len(payload.duplicate_entity_ids):
        raise ValidationError("All selected entities must belong to the active case")

    gid = primary.resolution_group_id or uuid.uuid4()
    if payload.action == "merge":
        primary.resolution_group_id = gid
        primary.resolution_status = "resolved_primary"
        primary.resolution_reason = f"Investigator merged: {payload.reason}"
        for dup in duplicates:
            dup.resolution_group_id = gid
            dup.resolution_status = "resolved_duplicate"
            dup.resolution_reason = (
                f"Investigator merged into {primary.display_label}: {payload.reason}"
            )
    else:
        primary.resolution_group_id = None
        primary.resolution_status = "standalone"
        primary.resolution_reason = f"Investigator kept separate: {payload.reason}"
        for dup in duplicates:
            dup.resolution_group_id = None
            dup.resolution_status = "standalone"
            dup.resolution_reason = f"Investigator kept separate: {payload.reason}"

    record_audit_event(
        db,
        user_id=current_user.id,
        case_id=case.id,
        action="entity.resolve",
        resource_type="extracted_entity",
        resource_id=str(primary.id),
        details={"action": payload.action, "count": len(duplicates)},
    )
    rebuild_case_relationships(db, case.id, current_user.id)
    db.commit()
    return {"status": "ok"}


@router.post("/correlate")
def correlate_case(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> dict[str, int]:
    case = get_owned_case(db, case_id, current_user.id)
    candidate_groups = run_entity_resolution(db, case.id)
    edge_count = rebuild_case_relationships(db, case.id, current_user.id)
    db.commit()
    return {"candidate_groups": candidate_groups, "edges": edge_count}


@router.get("/timeline", response_model=TimelineListResponse)
def get_timeline(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
    precision: str | None = Query(default=None),
    event_type: str | None = Query(default=None),
) -> TimelineListResponse:
    case = get_owned_case(db, case_id, current_user.id)
    rows = list_ordered_timeline(db, case.id, precision=precision, event_type=event_type)
    items: list[TimelineEventResponse] = []
    for ev, filename in rows:
        item = TimelineEventResponse.model_validate(ev)
        item.evidence_filename = filename
        items.append(item)
    return TimelineListResponse(items=items)


@router.patch("/timeline/{event_id}", response_model=TimelineEventResponse)
def update_timeline_event(
    case_id: uuid.UUID,
    event_id: uuid.UUID,
    payload: TimelineEventUpdateRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> TimelineEventResponse:
    case = get_owned_case(db, case_id, current_user.id)
    event = db.get(TimelineEvent, event_id)
    if event is None or event.case_id != case.id:
        raise NotFoundError("Timeline event")
    event.verification_status = payload.verification_status
    db.commit()
    db.refresh(event)
    return TimelineEventResponse.model_validate(event)


@router.get("/graph", response_model=CaseGraphResponse)
def get_case_graph(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> CaseGraphResponse:
    case = get_owned_case(db, case_id, current_user.id)
    payload = build_case_graph_payload(db, case.id)
    return CaseGraphResponse.model_validate(payload)
