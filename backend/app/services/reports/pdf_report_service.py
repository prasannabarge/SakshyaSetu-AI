from __future__ import annotations

import hashlib
import io
import uuid
from datetime import UTC, datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.entities import (
    EvidenceFile,
    EvidenceRelationship,
    ExtractedEntity,
    GeneratedReport,
)
from app.repositories.audit_repo import record_audit_event
from app.repositories.case_repo import get_owned_case
from app.services.correlation.intelligence_service import list_ordered_timeline
from app.services.storage_service import get_storage_backend


def _esc(text: str | None) -> str:
    if not text:
        return ""
    return (
        str(text)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def generate_case_pdf_report(
    db: Session,
    *,
    case_id: uuid.UUID,
    user_id: uuid.UUID,
    report_title: str | None,
    settings: Settings,
) -> GeneratedReport:
    case = get_owned_case(db, case_id, user_id)
    evidence_list = list(
        db.scalars(
            select(EvidenceFile)
            .where(EvidenceFile.case_id == case.id)
            .order_by(EvidenceFile.uploaded_at.asc())
        ).all()
    )
    entities = list(
        db.scalars(
            select(ExtractedEntity)
            .where(
                ExtractedEntity.case_id == case.id,
                ExtractedEntity.human_verification_status != "rejected",
            )
            .order_by(ExtractedEntity.entity_type.asc(), ExtractedEntity.created_at.asc())
        ).all()
    )
    relationships = list(
        db.scalars(
            select(EvidenceRelationship)
            .where(EvidenceRelationship.case_id == case.id)
            .order_by(EvidenceRelationship.created_at.asc())
        ).all()
    )
    timeline = list_ordered_timeline(db, case.id)

    title = (report_title or f"Investigation Support Report — {case.case_number}").strip()[:240]
    generated_at = datetime.now(UTC)

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=title,
    )

    styles = getSampleStyleSheet()
    h1 = ParagraphStyle(
        "SS_H1",
        parent=styles["Heading1"],
        fontSize=15,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=6,
    )
    h2 = ParagraphStyle(
        "SS_H2",
        parent=styles["Heading2"],
        fontSize=11,
        textColor=colors.HexColor("#1E40AF"),
        spaceBefore=10,
        spaceAfter=4,
    )
    body = ParagraphStyle(
        "SS_Body",
        parent=styles["BodyText"],
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#334155"),
    )
    cell_style = ParagraphStyle(
        "SS_Cell",
        parent=styles["BodyText"],
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor("#0F172A"),
    )

    story: list[object] = []
    story.append(
        Paragraph(
            "SakshyaSetu — Evidence Intelligence &amp; Investigation Support Report",
            h1,
        )
    )
    story.append(
        Paragraph(
            f"<b>Report Title:</b> {_esc(title)}<br/>"
            f"<b>Case Number:</b> {_esc(case.case_number)} &nbsp;&nbsp; "
            f"<b>Status:</b> {_esc(case.status)} &nbsp;&nbsp; "
            f"<b>Category:</b> {_esc(case.incident_type)}<br/>"
            f"<b>Generated (UTC):</b> {generated_at.strftime('%Y-%m-%d %H:%M:%S UTC')}",
            body,
        )
    )
    story.append(Spacer(1, 6))

    # Methodology & Limitations
    story.append(Paragraph("1. Scope, Verification Legend &amp; Limitations", h2))
    story.append(
        Paragraph(
            "This report organizes digital evidence submitted by the investigator. It is intended "
            "solely for investigation support and does <b>not</b> determine legal guilt, prove "
            "fraud, or replace law enforcement or certified forensic examination.<br/>"
            "• <b>SHA-256 Integrity:</b> Confirms whether stored file bytes match the recorded "
            "intake digest; it does not prove pre-intake authenticity or truthfulness of "
            "claims.<br/>"
            "• <b>Provenance Distinction:</b> Deterministic rule extractions are separated from "
            "uncalibrated Gemini AI suggestions and human investigator verification states.",
            body,
        )
    )

    # Case Description
    if case.description:
        story.append(Paragraph("2. Case Summary", h2))
        story.append(Paragraph(_esc(case.description), body))

    # Evidence Inventory
    story.append(Paragraph(f"3. Evidence Inventory ({len(evidence_list)} files)", h2))
    if evidence_list:
        ev_rows = [["Filename", "Category", "Status / OCR", "Size (B)", "SHA-256 Digest"]]
        for ev in evidence_list:
            ev_rows.append(
                [
                    Paragraph(_esc(ev.original_filename), cell_style),
                    Paragraph(_esc(ev.evidence_category), cell_style),
                    Paragraph(_esc(f"{ev.processing_status} / {ev.ocr_status}"), cell_style),
                    Paragraph(str(ev.byte_size), cell_style),
                    Paragraph(_esc(ev.sha256_hash), cell_style),
                ]
            )
        ev_tbl = Table(ev_rows, colWidths=[42 * mm, 28 * mm, 28 * mm, 18 * mm, 62 * mm])
        ev_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 0), 8),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(ev_tbl)
    else:
        story.append(Paragraph("No evidence files uploaded for this case.", body))

    # Extracted Entities
    story.append(Paragraph(f"4. Extracted Entities ({len(entities)})", h2))
    if entities:
        ent_rows = [
            ["Type", "Normalized Value", "Source Ref", "Method / Validation", "Verification"]
        ]
        for ent in entities[:80]:
            ent_rows.append(
                [
                    Paragraph(_esc(ent.entity_type), cell_style),
                    Paragraph(_esc(ent.display_label), cell_style),
                    Paragraph(_esc(ent.source_reference), cell_style),
                    Paragraph(
                        _esc(f"{ent.extraction_method} ({ent.validation_status})"), cell_style
                    ),
                    Paragraph(_esc(ent.human_verification_status), cell_style),
                ]
            )
        ent_tbl = Table(ent_rows, colWidths=[24 * mm, 52 * mm, 30 * mm, 44 * mm, 28 * mm])
        ent_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 0), 8),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(ent_tbl)
    else:
        story.append(Paragraph("No extracted entities recorded.", body))

    # Timeline
    story.append(Paragraph(f"5. Chronological Incident Timeline ({len(timeline)} events)", h2))
    if timeline:
        tl_rows = [["Timestamp (UTC)", "Precision", "Source Ref", "Event Summary"]]
        for ev, filename in timeline[:80]:
            ts_str = (
                ev.event_timestamp.strftime("%Y-%m-%d %H:%M UTC")
                if ev.event_timestamp
                else "Unknown"
            )
            tl_rows.append(
                [
                    Paragraph(_esc(ts_str), cell_style),
                    Paragraph(_esc(ev.timestamp_precision), cell_style),
                    Paragraph(_esc(f"{filename or ''} · {ev.source_reference}"), cell_style),
                    Paragraph(_esc(ev.title), cell_style),
                ]
            )
        tl_tbl = Table(tl_rows, colWidths=[34 * mm, 22 * mm, 46 * mm, 76 * mm])
        tl_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F1F5F9")),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 0), 8),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(tl_tbl)
    else:
        story.append(Paragraph("No timeline events reconstructed.", body))

    # Relationships summary
    story.append(Paragraph(f"6. Explainable Evidence Relationships ({len(relationships)})", h2))
    if relationships:
        for rel in relationships[:40]:
            story.append(
                Paragraph(
                    f"• <b>{_esc(rel.source_label)}</b> —[{_esc(rel.relationship_type)}]→ "
                    f"<b>{_esc(rel.target_label)}</b> "
                    f"<i>({_esc(rel.source_reference)}: {_esc(rel.supporting_basis)})</i>",
                    cell_style,
                )
            )
    else:
        story.append(Paragraph("No entity relationships constructed.", body))

    # Missing Information & Verification Notes
    pending_cnt = sum(1 for e in entities if e.human_verification_status == "pending")
    ai_cnt = sum(1 for e in entities if e.extraction_method == "gemini_ai")
    undated_cnt = sum(1 for ev, _ in timeline if ev.timestamp_precision == "unknown")
    partial_cnt = sum(1 for f in evidence_list if f.processing_status in {"partial", "failed"})

    story.append(Paragraph("7. Missing Information &amp; Verification Notes", h2))
    story.append(
        Paragraph(
            f"• Entities still awaiting investigator verification: <b>{pending_cnt}</b><br/>"
            f"• AI-suggested entities requiring human confirmation: <b>{ai_cnt}</b><br/>"
            f"• Timeline entries with unknown timestamps: <b>{undated_cnt}</b><br/>"
            f"• Evidence items with partial/failed extraction or unavailable OCR: "
            f"<b>{partial_cnt}</b>",
            body,
        )
    )

    doc.build(story)
    pdf_bytes = buffer.getvalue()
    sha256_digest = hashlib.sha256(pdf_bytes).hexdigest()

    storage = get_storage_backend(settings)
    storage_key = f"{user_id}/{case.id}/reports/{uuid.uuid4()}.pdf"
    storage.put_bytes(storage_key, pdf_bytes, "application/pdf")

    report = GeneratedReport(
        case_id=case.id,
        user_id=user_id,
        report_title=title,
        storage_key=storage_key,
        storage_provider=storage.provider_name,
        sha256_hash=sha256_digest,
        byte_size=len(pdf_bytes),
        summary_json={
            "evidence_count": len(evidence_list),
            "entity_count": len(entities),
            "pending_verifications": pending_cnt,
            "ai_suggested_entities": ai_cnt,
            "timeline_events": len(timeline),
            "undated_events": undated_cnt,
            "partial_or_failed_files": partial_cnt,
            "relationship_count": len(relationships),
        },
    )
    db.add(report)
    db.flush()

    record_audit_event(
        db,
        user_id=user_id,
        case_id=case.id,
        action="report.generate",
        resource_type="generated_report",
        resource_id=str(report.id),
        details={"byte_size": len(pdf_bytes), "sha256_prefix": sha256_digest[:16]},
    )
    db.commit()
    db.refresh(report)
    return report
