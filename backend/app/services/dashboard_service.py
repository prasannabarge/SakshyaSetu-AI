from __future__ import annotations

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.entities import AuditEvent, Case, EvidenceFile, ExtractedEntity
from app.repositories.case_repo import list_user_cases
from app.schemas.cases import AuditEventResponse, CaseResponse
from app.schemas.dashboard import DashboardSummaryResponse, ProcessingBreakdownItem


def get_dashboard_summary(db: Session, user_id: uuid.UUID) -> DashboardSummaryResponse:
    total_cases = int(db.scalar(select(func.count(Case.id)).where(Case.user_id == user_id)) or 0)
    open_cases = int(
        db.scalar(
            select(func.count(Case.id)).where(Case.user_id == user_id, Case.status == "open")
        )
        or 0
    )

    status_rows = db.execute(
        select(EvidenceFile.processing_status, func.count(EvidenceFile.id))
        .where(EvidenceFile.user_id == user_id)
        .group_by(EvidenceFile.processing_status)
    ).all()
    status_counts = {str(status): int(count) for status, count in status_rows}
    total_evidence = sum(status_counts.values())
    processed_evidence = status_counts.get("completed", 0)
    partial_or_failed = status_counts.get("partial", 0) + status_counts.get("failed", 0)

    breakdown = [
        ProcessingBreakdownItem(status=st, count=status_counts.get(st, 0))
        for st in ("uploaded", "processing", "completed", "partial", "failed")
    ]

    total_entities = int(
        db.scalar(
            select(func.count(ExtractedEntity.id)).where(ExtractedEntity.user_id == user_id)
        )
        or 0
    )
    pending_verifications = int(
        db.scalar(
            select(func.count(ExtractedEntity.id)).where(
                ExtractedEntity.user_id == user_id,
                ExtractedEntity.human_verification_status == "pending",
            )
        )
        or 0
    )
    verified_entities = int(
        db.scalar(
            select(func.count(ExtractedEntity.id)).where(
                ExtractedEntity.user_id == user_id,
                ExtractedEntity.human_verification_status == "verified",
            )
        )
        or 0
    )

    recent_case_rows = list_user_cases(db, user_id, limit=5, offset=0)
    recent_cases = [
        CaseResponse(
            id=c.id,
            case_number=c.case_number,
            title=c.title,
            incident_type=c.incident_type,
            description=c.description,
            status=c.status,
            retention_policy=c.retention_policy,
            ai_processing_enabled=c.ai_processing_enabled,
            evidence_count=ev_cnt,
            entity_count=ent_cnt,
            created_at=c.created_at,
            updated_at=c.updated_at,
        )
        for c, ev_cnt, ent_cnt in recent_case_rows
    ]

    recent_audit_rows = list(
        db.scalars(
            select(AuditEvent)
            .where(AuditEvent.user_id == user_id)
            .order_by(AuditEvent.created_at.desc())
            .limit(10)
        ).all()
    )
    recent_activity = [AuditEventResponse.model_validate(ev) for ev in recent_audit_rows]

    return DashboardSummaryResponse(
        total_cases=total_cases,
        open_cases=open_cases,
        total_evidence=total_evidence,
        processed_evidence=processed_evidence,
        partial_or_failed_evidence=partial_or_failed,
        total_entities=total_entities,
        pending_verifications=pending_verifications,
        verified_entities=verified_entities,
        processing_breakdown=breakdown,
        recent_cases=recent_cases,
        recent_activity=recent_activity,
    )
