from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import NotFoundError, ValidationError
from app.models.entities import (
    Case,
    EvidenceFile,
    ExtractedEntity,
    IntegrityRecord,
    ProcessingJob,
    TimelineEvent,
)
from app.repositories.audit_repo import record_audit_event
from app.repositories.case_repo import get_owned_case
from app.services.ai.gemini_extractor import extract_with_gemini
from app.services.correlation.intelligence_service import (
    rebuild_case_relationships,
    run_entity_resolution,
)
from app.services.extraction.document_parser import (
    ParsedDocument,
    parse_evidence_content,
    parse_timestamp_string,
)
from app.services.extraction.rule_extractor import extract_entities_from_document
from app.services.extraction.upload_validator import validate_upload_bytes
from app.services.normalization.entity_normalizer import normalize_entity
from app.services.storage_service import get_storage_backend


def _process_parsed_document(
    db: Session,
    *,
    case: Case,
    evidence: EvidenceFile,
    raw_bytes: bytes,
    run_ai: bool,
    settings: Settings,
) -> None:
    job = ProcessingJob(
        case_id=case.id,
        evidence_id=evidence.id,
        user_id=case.user_id,
        job_type="intake_extract",
        status="running",
        ai_used=False,
        ai_status="not_requested",
        started_at=datetime.now(UTC),
    )
    db.add(job)
    db.flush()

    evidence.processing_status = "processing"
    db.execute(delete(ExtractedEntity).where(ExtractedEntity.evidence_id == evidence.id))
    db.execute(delete(TimelineEvent).where(TimelineEvent.evidence_id == evidence.id))

    parsed_doc: ParsedDocument = parse_evidence_content(
        evidence.file_extension, raw_bytes, evidence.evidence_category
    )
    evidence.ocr_status = parsed_doc.ocr_status
    combined_text = parsed_doc.full_text

    candidates = extract_entities_from_document(parsed_doc)
    seen_keys: set[tuple[str, str, str]] = set()
    entity_rows: list[ExtractedEntity] = []

    for c in candidates:
        dedupe = (c.entity_type, c.normalized_value, c.source_reference)
        if dedupe in seen_keys:
            continue
        seen_keys.add(dedupe)
        entity_rows.append(
            ExtractedEntity(
                case_id=case.id,
                evidence_id=evidence.id,
                user_id=case.user_id,
                entity_type=c.entity_type,
                raw_value=c.raw_value,
                normalized_value=c.normalized_value,
                display_label=c.display_label,
                source_reference=c.source_reference,
                source_snippet=c.source_snippet,
                extraction_method=c.extraction_method,
                validation_status=c.validation_status,
                confidence_basis=c.confidence_basis,
                model_confidence_label=c.model_confidence_label,
                human_verification_status="pending",
                metadata_json={**c.metadata, "segment_index": c.segment_index},
            )
        )

    timeline_rows: list[TimelineEvent] = []
    for idx, seg in enumerate(parsed_doc.segments):
        # Record significant segments or segments with timestamps / extracted indicators
        has_ts = seg.timestamp.dt is not None
        is_chat_or_csv = evidence.evidence_category in {
            "whatsapp_chat",
            "sms",
            "email",
            "structured_csv",
            "bank_statement",
        }
        if not (has_ts or is_chat_or_csv or idx < 5):
            continue

        title_prefix = f"{seg.sender}: " if seg.sender else ""
        snippet_title = (title_prefix + seg.text.replace("\n", " "))[:110]
        timeline_rows.append(
            TimelineEvent(
                case_id=case.id,
                evidence_id=evidence.id,
                user_id=case.user_id,
                event_type=seg.event_type,
                title=snippet_title or f"Record in {evidence.original_filename}",
                description=seg.text[:600],
                event_timestamp=seg.timestamp.dt,
                raw_timestamp_text=seg.timestamp.raw_text,
                timestamp_precision=seg.timestamp.precision,
                timestamp_source=seg.timestamp.source,
                timezone_note=seg.timestamp.timezone_note,
                has_ambiguity=seg.timestamp.has_ambiguity,
                ambiguity_note=seg.timestamp.ambiguity_note,
                source_reference=seg.source_reference,
                confidence_basis="deterministic:document_segment_parser",
                verification_status="pending",
                sort_order=idx,
            )
        )

    # Optional AI structured extraction (strictly policy-gated & schema-validated)
    if run_ai:
        ai_res = extract_with_gemini(
            settings=settings,
            case_ai_enabled=case.ai_processing_enabled,
            run_ai=run_ai,
            text_content=combined_text,
            image_bytes=raw_bytes if evidence.mime_type.startswith("image/") else None,
            mime_type=evidence.mime_type,
        )
        job.ai_status = ai_res.status
        job.error_code = ai_res.error_code
        job.error_message = ai_res.error_message

        if ai_res.status == "completed" and ai_res.payload is not None:
            job.ai_used = True
            if ai_res.payload.ocr_transcription and not combined_text:
                combined_text = ai_res.payload.ocr_transcription.strip()
                evidence.ocr_status = "completed"

            for ai_ent in ai_res.payload.entities:
                norm = normalize_entity(ai_ent.entity_type, ai_ent.raw_value)
                dedupe = (ai_ent.entity_type, norm.normalized_value, ai_ent.source_reference)
                if dedupe in seen_keys:
                    continue
                seen_keys.add(dedupe)
                entity_rows.append(
                    ExtractedEntity(
                        case_id=case.id,
                        evidence_id=evidence.id,
                        user_id=case.user_id,
                        entity_type=ai_ent.entity_type,
                        raw_value=ai_ent.raw_value,
                        normalized_value=norm.normalized_value,
                        display_label=norm.display_label,
                        source_reference=ai_ent.source_reference,
                        source_snippet=ai_ent.source_snippet[:260],
                        extraction_method="gemini_ai",
                        validation_status=norm.validation_status,
                        confidence_basis=f"ai:uncalibrated+{norm.confidence_basis}",
                        model_confidence_label=ai_ent.model_confidence_label,
                        human_verification_status="pending",
                        metadata_json={**norm.metadata, "segment_index": 0},
                    )
                )

            for idx_ai, ai_ev in enumerate(ai_res.payload.timeline_events):
                parsed_ts = (
                    parse_timestamp_string(ai_ev.raw_timestamp_text, None, source="ai_extracted")
                    if ai_ev.raw_timestamp_text
                    else parse_timestamp_string("", None, source="missing")
                )
                timeline_rows.append(
                    TimelineEvent(
                        case_id=case.id,
                        evidence_id=evidence.id,
                        user_id=case.user_id,
                        event_type=ai_ev.event_type,
                        title=ai_ev.title[:240],
                        description=ai_ev.description[:600],
                        event_timestamp=parsed_ts.dt,
                        raw_timestamp_text=parsed_ts.raw_text,
                        timestamp_precision=parsed_ts.precision,
                        timestamp_source=parsed_ts.source,
                        timezone_note=parsed_ts.timezone_note,
                        has_ambiguity=parsed_ts.has_ambiguity,
                        ambiguity_note=parsed_ts.ambiguity_note,
                        source_reference=ai_ev.source_reference,
                        confidence_basis="ai:uncalibrated_timeline_suggestion",
                        verification_status="pending",
                        sort_order=len(timeline_rows) + idx_ai,
                    )
                )

    evidence.extracted_text = combined_text[:50000] if combined_text else None
    meta = dict(evidence.metadata_json or {})
    if parsed_doc.ocr_note:
        meta["ocr_note"] = parsed_doc.ocr_note
    evidence.metadata_json = meta

    if (
        evidence.mime_type.startswith("image/")
        and evidence.ocr_status in {"unavailable", "failed"}
        and not evidence.extracted_text
    ):
        evidence.processing_status = "partial"
        job.status = "partial"
    elif run_ai and job.ai_status == "failed":
        evidence.processing_status = "partial"
        job.status = "partial"
    else:
        evidence.processing_status = "completed"
        job.status = "completed"

    evidence.processed_at = datetime.now(UTC)
    db.add_all(entity_rows)
    db.add_all(timeline_rows)
    db.flush()

    candidate_groups = run_entity_resolution(db, case.id)
    edge_count = rebuild_case_relationships(db, case.id, case.user_id)

    job.completed_at = datetime.now(UTC)
    job.metrics_json = {
        "entities_extracted": len(entity_rows),
        "timeline_events": len(timeline_rows),
        "candidate_duplicate_groups": candidate_groups,
        "graph_edges": edge_count,
    }


def ingest_evidence_file(
    db: Session,
    *,
    case_id: uuid.UUID,
    user_id: uuid.UUID,
    raw_filename: str | None,
    content: bytes,
    evidence_category: str,
    run_ai: bool,
    settings: Settings,
) -> EvidenceFile:
    case = get_owned_case(db, case_id, user_id)
    validated = validate_upload_bytes(raw_filename, content, settings.max_upload_bytes)

    storage = get_storage_backend(settings)
    storage_key = f"{user_id}/{case.id}/{uuid.uuid4()}{validated.extension}"
    storage.put_bytes(storage_key, content, validated.verified_mime_type)

    metadata: dict[str, object] = {}
    if validated.image_dimensions:
        metadata["width"] = validated.image_dimensions[0]
        metadata["height"] = validated.image_dimensions[1]

    evidence = EvidenceFile(
        case_id=case.id,
        user_id=user_id,
        original_filename=validated.safe_filename,
        storage_key=storage_key,
        storage_provider=storage.provider_name,
        file_extension=validated.extension,
        mime_type=validated.verified_mime_type,
        byte_size=validated.byte_size,
        sha256_hash=validated.sha256_hash,
        evidence_category=evidence_category,
        processing_status="uploaded",
        ocr_status="not_applicable",
        page_count=validated.page_count,
        metadata_json=metadata,
    )
    db.add(evidence)
    db.flush()

    # Initial intake integrity baseline record
    db.add(
        IntegrityRecord(
            case_id=case.id,
            evidence_id=evidence.id,
            user_id=user_id,
            recorded_sha256=validated.sha256_hash,
            verified_sha256=validated.sha256_hash,
            verification_status="matched",
            checked_by=user_id,
            notes="Initial SHA-256 computed at evidence intake.",
        )
    )

    _process_parsed_document(
        db,
        case=case,
        evidence=evidence,
        raw_bytes=content,
        run_ai=run_ai,
        settings=settings,
    )

    record_audit_event(
        db,
        user_id=user_id,
        case_id=case.id,
        action="evidence.upload",
        resource_type="evidence_file",
        resource_id=str(evidence.id),
        details={
            "file_extension": validated.extension,
            "byte_size": validated.byte_size,
            "processing_status": evidence.processing_status,
            "sha256_prefix": validated.sha256_hash[:16],
        },
    )
    db.commit()
    db.refresh(evidence)
    return evidence


def reprocess_evidence_file(
    db: Session,
    *,
    case_id: uuid.UUID,
    evidence_id: uuid.UUID,
    user_id: uuid.UUID,
    use_ai: bool,
    settings: Settings,
) -> EvidenceFile:
    case = get_owned_case(db, case_id, user_id)
    evidence = db.get(EvidenceFile, evidence_id)
    if evidence is None or evidence.case_id != case.id:
        raise NotFoundError("Evidence file")
    if use_ai and not case.ai_processing_enabled:
        raise ValidationError(
            "Enable AI processing in Case Settings before invoking Gemini AI extraction",
            code="ai_disabled_by_case_policy",
        )

    storage = get_storage_backend(settings)
    raw_bytes = storage.get_bytes(evidence.storage_key)

    _process_parsed_document(
        db,
        case=case,
        evidence=evidence,
        raw_bytes=raw_bytes,
        run_ai=use_ai,
        settings=settings,
    )

    record_audit_event(
        db,
        user_id=user_id,
        case_id=case.id,
        action="evidence.reprocess",
        resource_type="evidence_file",
        resource_id=str(evidence.id),
        details={"use_ai": use_ai, "processing_status": evidence.processing_status},
    )
    db.commit()
    db.refresh(evidence)
    return evidence
