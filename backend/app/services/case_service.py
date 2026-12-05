from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import ValidationError
from app.models.entities import Case, EvidenceFile, ExtractedEntity, GeneratedReport
from app.repositories.audit_repo import record_audit_event
from app.repositories.case_repo import generate_case_number, get_owned_case, list_user_cases
from app.schemas.cases import CaseCreate, CaseResponse, CaseUpdate
from app.services.storage_service import get_storage_backend


def _to_case_response(case: Case, evidence_count: int = 0, entity_count: int = 0) -> CaseResponse:
    return CaseResponse(
        id=case.id,
        case_number=case.case_number,
        title=case.title,
        incident_type=case.incident_type,
        description=case.description,
        status=case.status,
        retention_policy=case.retention_policy,
        ai_processing_enabled=case.ai_processing_enabled,
        evidence_count=evidence_count,
        entity_count=entity_count,
        created_at=case.created_at,
        updated_at=case.updated_at,
    )


def create_case(db: Session, user_id: uuid.UUID, payload: CaseCreate) -> CaseResponse:
    cleaned_title = payload.title.strip()
    if len(cleaned_title) < 3:
        raise ValidationError("Case title must contain at least 3 non-whitespace characters")

    case = Case(
        user_id=user_id,
        case_number=generate_case_number(db),
        title=cleaned_title,
        incident_type=payload.incident_type,
        description=payload.description.strip() if payload.description else None,
        status="open",
        retention_policy=payload.retention_policy,
        ai_processing_enabled=payload.ai_processing_enabled,
    )
    db.add(case)
    db.flush()

    record_audit_event(
        db,
        user_id=user_id,
        case_id=case.id,
        action="case.create",
        resource_type="case",
        resource_id=str(case.id),
        details={
            "case_number": case.case_number,
            "incident_type": case.incident_type,
            "ai_processing_enabled": case.ai_processing_enabled,
        },
    )
    db.commit()
    db.refresh(case)
    return _to_case_response(case, 0, 0)


def list_cases(
    db: Session,
    user_id: uuid.UUID,
    *,
    status: str | None = None,
    search: str | None = None,
) -> list[CaseResponse]:
    rows = list_user_cases(db, user_id, status=status, search=search)
    return [_to_case_response(case, ev_cnt, ent_cnt) for case, ev_cnt, ent_cnt in rows]


def get_case_detail(db: Session, case_id: uuid.UUID, user_id: uuid.UUID) -> CaseResponse:
    case = get_owned_case(db, case_id, user_id)
    ev_cnt = int(
        db.scalar(select(func.count(EvidenceFile.id)).where(EvidenceFile.case_id == case.id)) or 0
    )
    ent_cnt = int(
        db.scalar(select(func.count(ExtractedEntity.id)).where(ExtractedEntity.case_id == case.id))
        or 0
    )
    return _to_case_response(case, ev_cnt, ent_cnt)


def update_case(
    db: Session, case_id: uuid.UUID, user_id: uuid.UUID, payload: CaseUpdate
) -> CaseResponse:
    case = get_owned_case(db, case_id, user_id)
    changed_fields: list[str] = []

    if payload.title is not None:
        cleaned = payload.title.strip()
        if len(cleaned) < 3:
            raise ValidationError("Case title must be at least 3 characters")
        case.title = cleaned
        changed_fields.append("title")
    if payload.incident_type is not None:
        case.incident_type = payload.incident_type
        changed_fields.append("incident_type")
    if payload.description is not None:
        case.description = payload.description.strip() or None
        changed_fields.append("description")
    if payload.status is not None:
        case.status = payload.status
        changed_fields.append("status")
    if payload.retention_policy is not None:
        case.retention_policy = payload.retention_policy
        changed_fields.append("retention_policy")
    if payload.ai_processing_enabled is not None:
        case.ai_processing_enabled = payload.ai_processing_enabled
        changed_fields.append("ai_processing_enabled")

    if changed_fields:
        record_audit_event(
            db,
            user_id=user_id,
            case_id=case.id,
            action="case.update",
            resource_type="case",
            resource_id=str(case.id),
            details={"updated_fields": changed_fields},
        )
        db.commit()
        db.refresh(case)

    return get_case_detail(db, case.id, user_id)


def delete_case(
    db: Session,
    case_id: uuid.UUID,
    user_id: uuid.UUID,
    confirm_case_number: str,
    settings: Settings,
) -> None:
    case = get_owned_case(db, case_id, user_id)
    if confirm_case_number.strip() != case.case_number:
        raise ValidationError(
            "Case number confirmation does not match retention deletion requirement",
            code="retention_confirmation_mismatch",
        )

    evidence_keys = list(
        db.scalars(select(EvidenceFile.storage_key).where(EvidenceFile.case_id == case.id)).all()
    )
    report_keys = list(
        db.scalars(
            select(GeneratedReport.storage_key).where(GeneratedReport.case_id == case.id)
        ).all()
    )

    storage = get_storage_backend(settings)
    for key in [*evidence_keys, *report_keys]:
        storage.delete_object(key)

    deleted_id = str(case.id)
    deleted_number = case.case_number
    db.delete(case)
    db.flush()

    record_audit_event(
        db,
        user_id=user_id,
        case_id=None,
        action="case.delete",
        resource_type="case",
        resource_id=deleted_id,
        details={
            "case_number": deleted_number,
            "deleted_objects": len(evidence_keys) + len(report_keys),
        },
    )
    db.commit()
