from __future__ import annotations

import secrets
import uuid
from datetime import UTC, datetime

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import AuthorizationError, NotFoundError
from app.models.entities import Case, EvidenceFile, ExtractedEntity


def generate_case_number(db: Session) -> str:
    year = datetime.now(UTC).year
    for _ in range(10):
        suffix = secrets.token_hex(3).upper()
        candidate = f"SS-{year}-{suffix}"
        existing = db.scalar(select(Case.id).where(Case.case_number == candidate))
        if existing is None:
            return candidate
    return f"SS-{year}-{uuid.uuid4().hex[:6].upper()}"


def get_owned_case(db: Session, case_id: uuid.UUID, user_id: uuid.UUID) -> Case:
    case = db.get(Case, case_id)
    if case is None:
        raise NotFoundError("Case")
    if case.user_id != user_id:
        raise AuthorizationError("You do not have permission to access this case")
    return case


def list_user_cases(
    db: Session,
    user_id: uuid.UUID,
    *,
    status: str | None = None,
    search: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[tuple[Case, int, int]]:
    evidence_counts = (
        select(EvidenceFile.case_id, func.count(EvidenceFile.id).label("ev_cnt"))
        .group_by(EvidenceFile.case_id)
        .subquery()
    )
    entity_counts = (
        select(ExtractedEntity.case_id, func.count(ExtractedEntity.id).label("ent_cnt"))
        .group_by(ExtractedEntity.case_id)
        .subquery()
    )

    stmt = (
        select(
            Case,
            func.coalesce(evidence_counts.c.ev_cnt, 0),
            func.coalesce(entity_counts.c.ent_cnt, 0),
        )
        .outerjoin(evidence_counts, Case.id == evidence_counts.c.case_id)
        .outerjoin(entity_counts, Case.id == entity_counts.c.case_id)
        .where(Case.user_id == user_id)
    )

    if status:
        stmt = stmt.where(Case.status == status)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(or_(Case.title.ilike(pattern), Case.case_number.ilike(pattern)))

    stmt = stmt.order_by(Case.updated_at.desc()).limit(limit).offset(offset)
    rows = db.execute(stmt).all()
    return [(row[0], int(row[1]), int(row[2])) for row in rows]
