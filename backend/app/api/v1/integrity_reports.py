from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import Settings, get_settings
from app.core.exceptions import NotFoundError
from app.db.session import get_db
from app.models.entities import GeneratedReport
from app.repositories.case_repo import get_owned_case
from app.schemas.reports import (
    GeneratedReportResponse,
    IntegrityItemResponse,
    IntegrityListResponse,
    ReportCreateRequest,
    ReportListResponse,
)
from app.services.integrity import integrity_service
from app.services.reports.pdf_report_service import generate_case_pdf_report
from app.services.storage_service import get_storage_backend

router = APIRouter(prefix="/cases/{case_id}", tags=["integrity_reports"])

CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]
DbSession = Annotated[Session, Depends(get_db)]
AppSettings = Annotated[Settings, Depends(get_settings)]


@router.get("/integrity", response_model=IntegrityListResponse)
def list_integrity(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> IntegrityListResponse:
    items = integrity_service.list_case_integrity(db, case_id, current_user.id)
    return IntegrityListResponse(items=items)


@router.post("/integrity/{evidence_id}/verify", response_model=IntegrityItemResponse)
def verify_integrity(
    case_id: uuid.UUID,
    evidence_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
    settings: AppSettings,
) -> IntegrityItemResponse:
    return integrity_service.verify_evidence_integrity(
        db,
        case_id=case_id,
        evidence_id=evidence_id,
        user_id=current_user.id,
        settings=settings,
    )


@router.get("/reports", response_model=ReportListResponse)
def list_reports(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> ReportListResponse:
    case = get_owned_case(db, case_id, current_user.id)
    rows = list(
        db.scalars(
            select(GeneratedReport)
            .where(GeneratedReport.case_id == case.id)
            .order_by(GeneratedReport.created_at.desc())
        ).all()
    )
    return ReportListResponse(items=[GeneratedReportResponse.model_validate(r) for r in rows])


@router.post(
    "/reports",
    response_model=GeneratedReportResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_report(
    case_id: uuid.UUID,
    payload: ReportCreateRequest,
    current_user: CurrentUser,
    db: DbSession,
    settings: AppSettings,
) -> GeneratedReportResponse:
    report = generate_case_pdf_report(
        db,
        case_id=case_id,
        user_id=current_user.id,
        report_title=payload.report_title,
        settings=settings,
    )
    return GeneratedReportResponse.model_validate(report)


@router.get("/reports/{report_id}/download")
def download_report(
    case_id: uuid.UUID,
    report_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
    settings: AppSettings,
) -> Response:
    case = get_owned_case(db, case_id, current_user.id)
    report = db.get(GeneratedReport, report_id)
    if report is None or report.case_id != case.id:
        raise NotFoundError("Generated report")
    storage = get_storage_backend(settings)
    pdf_bytes = storage.get_bytes(report.storage_key)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{case.case_number}-report.pdf"',
            "X-Content-Type-Options": "nosniff",
        },
    )
