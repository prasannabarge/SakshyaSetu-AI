from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.entities import AuditEvent
from app.repositories.case_repo import get_owned_case
from app.schemas.cases import (
    AuditEventResponse,
    AuditListResponse,
    CaseCreate,
    CaseDeleteRequest,
    CaseListResponse,
    CaseResponse,
    CaseUpdate,
)
from app.services import case_service

router = APIRouter(prefix="/cases", tags=["cases"])

CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]
DbSession = Annotated[Session, Depends(get_db)]
AppSettings = Annotated[Settings, Depends(get_settings)]


@router.get("", response_model=CaseListResponse)
def list_cases(
    current_user: CurrentUser,
    db: DbSession,
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=120),
) -> CaseListResponse:
    items = case_service.list_cases(db, current_user.id, status=status_filter, search=search)
    return CaseListResponse(items=items)


@router.post("", response_model=CaseResponse, status_code=status.HTTP_201_CREATED)
def create_case(
    payload: CaseCreate,
    current_user: CurrentUser,
    db: DbSession,
) -> CaseResponse:
    return case_service.create_case(db, current_user.id, payload)


@router.get("/{case_id}", response_model=CaseResponse)
def get_case(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> CaseResponse:
    return case_service.get_case_detail(db, case_id, current_user.id)


@router.patch("/{case_id}", response_model=CaseResponse)
def update_case(
    case_id: uuid.UUID,
    payload: CaseUpdate,
    current_user: CurrentUser,
    db: DbSession,
) -> CaseResponse:
    return case_service.update_case(db, case_id, current_user.id, payload)


@router.delete("/{case_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_case(
    case_id: uuid.UUID,
    payload: CaseDeleteRequest,
    current_user: CurrentUser,
    db: DbSession,
    settings: AppSettings,
) -> None:
    case_service.delete_case(
        db,
        case_id=case_id,
        user_id=current_user.id,
        confirm_case_number=payload.confirm_case_number,
        settings=settings,
    )


@router.get("/{case_id}/audit", response_model=AuditListResponse)
def list_case_audit(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> AuditListResponse:
    case = get_owned_case(db, case_id, current_user.id)
    events = list(
        db.scalars(
            select(AuditEvent)
            .where(AuditEvent.case_id == case.id, AuditEvent.user_id == current_user.id)
            .order_by(AuditEvent.created_at.desc())
            .limit(100)
        ).all()
    )
    return AuditListResponse(items=[AuditEventResponse.model_validate(ev) for ev in events])
