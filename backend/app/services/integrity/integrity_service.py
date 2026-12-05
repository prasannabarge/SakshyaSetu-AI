from __future__ import annotations

import hashlib
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import NotFoundError, StorageError
from app.models.entities import EvidenceFile, IntegrityRecord
from app.repositories.audit_repo import record_audit_event
from app.repositories.case_repo import get_owned_case
from app.schemas.reports import IntegrityItemResponse, IntegrityVerificationDetail
from app.services.storage_service import get_storage_backend


def list_case_integrity(
    db: Session, case_id: uuid.UUID, user_id: uuid.UUID
) -> list[IntegrityItemResponse]:
    case = get_owned_case(db, case_id, user_id)
    evidence_list = list(
        db.scalars(
            select(EvidenceFile)
            .where(EvidenceFile.case_id == case.id)
            .order_by(EvidenceFile.uploaded_at.desc())
        ).all()
    )
    records = list(
        db.scalars(
            select(IntegrityRecord)
            .where(IntegrityRecord.case_id == case.id)
            .order_by(IntegrityRecord.checked_at.desc())
        ).all()
    )
    latest_by_evidence: dict[uuid.UUID, IntegrityRecord] = {}
    for rec in records:
        if rec.evidence_id not in latest_by_evidence:
            latest_by_evidence[rec.evidence_id] = rec

    items: list[IntegrityItemResponse] = []
    for ev in evidence_list:
        latest = latest_by_evidence.get(ev.id)
        items.append(
            IntegrityItemResponse(
                evidence_id=ev.id,
                original_filename=ev.original_filename,
                mime_type=ev.mime_type,
                byte_size=ev.byte_size,
                recorded_sha256=ev.sha256_hash,
                uploaded_at=ev.uploaded_at,
                latest_verification=(
                    IntegrityVerificationDetail(
                        id=latest.id,
                        verified_sha256=latest.verified_sha256,
                        verification_status=latest.verification_status,
                        checked_at=latest.checked_at,
                        notes=latest.notes,
                    )
                    if latest
                    else None
                ),
            )
        )
    return items


def verify_evidence_integrity(
    db: Session,
    *,
    case_id: uuid.UUID,
    evidence_id: uuid.UUID,
    user_id: uuid.UUID,
    settings: Settings,
) -> IntegrityItemResponse:
    case = get_owned_case(db, case_id, user_id)
    evidence = db.get(EvidenceFile, evidence_id)
    if evidence is None or evidence.case_id != case.id:
        raise NotFoundError("Evidence file")

    storage = get_storage_backend(settings)
    try:
        stored_bytes = storage.get_bytes(evidence.storage_key)
        computed_sha256 = hashlib.sha256(stored_bytes).hexdigest()
        if computed_sha256 == evidence.sha256_hash:
            status_val = "matched"
            note = "Stored evidence bytes match recorded SHA-256 intake digest."
        else:
            status_val = "mismatch"
            note = "WARNING: Stored bytes SHA-256 differs from recorded intake digest."
    except StorageError:
        computed_sha256 = "0" * 64
        status_val = "storage_missing"
        note = "Evidence object could not be retrieved from private storage."

    record = IntegrityRecord(
        case_id=case.id,
        evidence_id=evidence.id,
        user_id=user_id,
        recorded_sha256=evidence.sha256_hash,
        verified_sha256=computed_sha256,
        verification_status=status_val,
        checked_by=user_id,
        notes=note,
    )
    db.add(record)
    db.flush()

    record_audit_event(
        db,
        user_id=user_id,
        case_id=case.id,
        action="integrity.verify",
        resource_type="evidence_file",
        resource_id=str(evidence.id),
        details={"verification_status": status_val},
    )
    db.commit()
    db.refresh(record)

    return IntegrityItemResponse(
        evidence_id=evidence.id,
        original_filename=evidence.original_filename,
        mime_type=evidence.mime_type,
        byte_size=evidence.byte_size,
        recorded_sha256=evidence.sha256_hash,
        uploaded_at=evidence.uploaded_at,
        latest_verification=IntegrityVerificationDetail(
            id=record.id,
            verified_sha256=record.verified_sha256,
            verification_status=record.verification_status,
            checked_at=record.checked_at,
            notes=record.notes,
        ),
    )
