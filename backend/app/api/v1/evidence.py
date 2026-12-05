from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import Settings, get_settings
from app.core.exceptions import NotFoundError, ValidationError
from app.db.session import get_db
from app.models.entities import EvidenceFile
from app.repositories.case_repo import get_owned_case
from app.schemas.evidence import (
    EvidenceCategoryLiteral,
    EvidenceListResponse,
    EvidenceResponse,
    ReprocessRequest,
)
from app.services import evidence_service
from app.services.storage_service import get_storage_backend

router = APIRouter(prefix="/cases/{case_id}/evidence", tags=["evidence"])

CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]
DbSession = Annotated[Session, Depends(get_db)]
AppSettings = Annotated[Settings, Depends(get_settings)]

VALID_CATEGORIES = {
    "whatsapp_chat",
    "sms",
    "email",
    "screenshot",
    "payment_receipt",
    "bank_statement",
    "pdf_document",
    "structured_csv",
    "other",
}


@router.get("", response_model=EvidenceListResponse)
def list_evidence(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> EvidenceListResponse:
    case = get_owned_case(db, case_id, current_user.id)
    rows = list(
        db.scalars(
            select(EvidenceFile)
            .where(EvidenceFile.case_id == case.id)
            .order_by(EvidenceFile.uploaded_at.desc())
        ).all()
    )
    return EvidenceListResponse(items=[EvidenceResponse.model_validate(r) for r in rows])


@router.post("", response_model=EvidenceResponse, status_code=status.HTTP_201_CREATED)
async def upload_evidence(
    case_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
    settings: AppSettings,
    file: Annotated[UploadFile, File()],
    evidence_category: Annotated[EvidenceCategoryLiteral, Form()] = "other",
    run_ai: Annotated[bool, Form()] = False,
) -> EvidenceResponse:
    if evidence_category not in VALID_CATEGORIES:
        raise ValidationError("Invalid evidence category")
    # Read bounded bytes (max_upload_bytes + 1) to prevent loading oversized uploads into memory
    content = await file.read(settings.max_upload_bytes + 1)
    evidence = evidence_service.ingest_evidence_file(
        db,
        case_id=case_id,
        user_id=current_user.id,
        raw_filename=file.filename,
        content=content,
        evidence_category=evidence_category,
        run_ai=run_ai,
        settings=settings,
    )
    return EvidenceResponse.model_validate(evidence)


@router.get("/{evidence_id}", response_model=EvidenceResponse)
def get_evidence(
    case_id: uuid.UUID,
    evidence_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> EvidenceResponse:
    case = get_owned_case(db, case_id, current_user.id)
    evidence = db.get(EvidenceFile, evidence_id)
    if evidence is None or evidence.case_id != case.id:
        raise NotFoundError("Evidence file")
    return EvidenceResponse.model_validate(evidence)


@router.get("/{evidence_id}/download")
def download_evidence(
    case_id: uuid.UUID,
    evidence_id: uuid.UUID,
    current_user: CurrentUser,
    db: DbSession,
    settings: AppSettings,
) -> Response:
    case = get_owned_case(db, case_id, current_user.id)
    evidence = db.get(EvidenceFile, evidence_id)
    if evidence is None or evidence.case_id != case.id:
        raise NotFoundError("Evidence file")
    storage = get_storage_backend(settings)
    raw = storage.get_bytes(evidence.storage_key)
    return Response(
        content=raw,
        media_type=evidence.mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{evidence.original_filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post("/{evidence_id}/reprocess", response_model=EvidenceResponse)
def reprocess_evidence(
    case_id: uuid.UUID,
    evidence_id: uuid.UUID,
    payload: ReprocessRequest,
    current_user: CurrentUser,
    db: DbSession,
    settings: AppSettings,
) -> EvidenceResponse:
    evidence = evidence_service.reprocess_evidence_file(
        db,
        case_id=case_id,
        evidence_id=evidence_id,
        user_id=current_user.id,
        use_ai=payload.use_ai,
        settings=settings,
    )
    return EvidenceResponse.model_validate(evidence)
