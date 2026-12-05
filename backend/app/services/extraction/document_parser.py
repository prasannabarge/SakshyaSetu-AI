from __future__ import annotations

import csv
import io
import re
from dataclasses import dataclass
from datetime import UTC, datetime

import pymupdf

from app.services.extraction.ocr_service import extract_text_from_image_bytes
from app.services.extraction.upload_validator import decode_text_bytes

# WhatsApp export patterns:
# 1) 14/03/2026, 10:15 pm - Sender: Message
# 2) [14/03/2026, 10:15:22 PM] Sender: Message
# 3) 2026-03-14 22:15 - Sender: Message
_WHATSAPP_LINE_RE = re.compile(
    r"^\[?(?P<date>\d{1,4}[/-]\d{1,2}[/-]\d{2,4}),?\s+"
    r"(?P<time>\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp][Mm])?)\]?"
    r"(?:\s*-\s*|\s+)"
    r"(?:(?P<sender>[^:\n]{1,80}):\s*)?"
    r"(?P<body>.+)$"
)

_GENERIC_ISO_TS_RE = re.compile(
    r"\b(?P<iso>\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)\b"
)
_DMY_TS_RE = re.compile(
    r"\b(?P<date>\d{1,2}[/-]\d{1,2}[/-]\d{2,4})(?:[,\s]+(?P<time>\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp][Mm])?))?\b"
)


@dataclass(frozen=True)
class ParsedTimestamp:
    dt: datetime | None
    raw_text: str | None
    precision: str  # explicit | contextual | unknown
    source: str
    timezone_note: str | None
    has_ambiguity: bool
    ambiguity_note: str | None


@dataclass(frozen=True)
class ParsedSegment:
    segment_index: int
    source_reference: str
    text: str
    event_type: str  # message | transaction | document_event | other
    sender: str | None
    timestamp: ParsedTimestamp


@dataclass(frozen=True)
class ParsedDocument:
    full_text: str
    segments: list[ParsedSegment]
    ocr_status: str
    ocr_note: str | None


def parse_timestamp_string(
    raw_date: str, raw_time: str | None = None, source: str = "evidence_text"
) -> ParsedTimestamp:
    raw = f"{raw_date} {raw_time}".strip() if raw_time else raw_date.strip()
    if not raw:
        return ParsedTimestamp(
            dt=None,
            raw_text=None,
            precision="unknown",
            source="missing",
            timezone_note=None,
            has_ambiguity=False,
            ambiguity_note=None,
        )

    # ISO-8601 check
    iso_candidate = raw.replace(" ", "T")
    try:
        dt = datetime.fromisoformat(iso_candidate.replace("Z", "+00:00"))
        tz_note = (
            "Explicit offset in evidence"
            if dt.tzinfo
            else "Timezone unspecified; normalized to UTC"
        )
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=UTC)
        return ParsedTimestamp(
            dt=dt.astimezone(UTC),
            raw_text=raw,
            precision="explicit",
            source=source,
            timezone_note=tz_note,
            has_ambiguity=False,
            ambiguity_note=None,
        )
    except ValueError:
        pass

    # Detect DD/MM vs MM/DD ambiguity when both numbers <= 12
    has_ambiguity = False
    ambiguity_note: str | None = None
    sep_match = re.match(r"^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$", raw_date.strip())
    if sep_match:
        first_num, second_num = int(sep_match.group(1)), int(sep_match.group(2))
        if 1 <= first_num <= 12 and 1 <= second_num <= 12 and first_num != second_num:
            has_ambiguity = True
            ambiguity_note = (
                f"Date '{raw_date}' is ambiguous between DD/MM and MM/DD; interpreted as DD/MM."
            )

    formats = [
        "%d/%m/%Y %I:%M:%S %p",
        "%d/%m/%Y %I:%M %p",
        "%d/%m/%Y %H:%M:%S",
        "%d/%m/%Y %H:%M",
        "%d-%m-%Y %I:%M:%S %p",
        "%d-%m-%Y %I:%M %p",
        "%d-%m-%Y %H:%M:%S",
        "%d-%m-%Y %H:%M",
        "%d/%m/%y %I:%M %p",
        "%d/%m/%y %H:%M",
        "%d-%m-%y %H:%M",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%d/%m/%Y",
        "%d-%m-%Y",
        "%Y-%m-%d",
        "%m/%d/%Y %I:%M %p",
        "%m/%d/%Y %H:%M",
    ]
    cleaned_raw = re.sub(r"\s+", " ", raw.replace(",", " ")).strip()
    for fmt in formats:
        try:
            dt = datetime.strptime(cleaned_raw, fmt).replace(tzinfo=UTC)
            precision = "explicit" if raw_time else "contextual"
            return ParsedTimestamp(
                dt=dt,
                raw_text=raw,
                precision=precision,
                source=source,
                timezone_note="Timezone not specified in source; assumed UTC display",
                has_ambiguity=has_ambiguity,
                ambiguity_note=ambiguity_note,
            )
        except ValueError:
            continue

    return ParsedTimestamp(
        dt=None,
        raw_text=raw,
        precision="unknown",
        source=source,
        timezone_note=None,
        has_ambiguity=True,
        ambiguity_note=f"Timestamp string '{raw}' could not be unambiguously parsed.",
    )


def _find_inline_timestamp(text: str, source: str) -> ParsedTimestamp:
    iso_m = _GENERIC_ISO_TS_RE.search(text)
    if iso_m:
        return parse_timestamp_string(iso_m.group("iso"), None, source=source)
    dmy_m = _DMY_TS_RE.search(text)
    if dmy_m:
        return parse_timestamp_string(dmy_m.group("date"), dmy_m.group("time"), source=source)
    return ParsedTimestamp(
        dt=None,
        raw_text=None,
        precision="unknown",
        source="missing",
        timezone_note=None,
        has_ambiguity=False,
        ambiguity_note=None,
    )


def parse_text_evidence(text: str, category: str) -> ParsedDocument:
    lines = text.splitlines()
    segments: list[ParsedSegment] = []
    current_msg_lines: list[str] = []
    current_meta: tuple[int, str | None, ParsedTimestamp] | None = None

    def flush_current() -> None:
        if current_meta is None:
            return
        start_line, sender, ts = current_meta
        body = "\n".join(current_msg_lines).strip()
        if body:
            segments.append(
                ParsedSegment(
                    segment_index=len(segments),
                    source_reference=f"Line {start_line}",
                    text=body,
                    event_type=(
                        "message" if category in {"whatsapp_chat", "sms", "email"} else "other"
                    ),
                    sender=sender,
                    timestamp=ts,
                )
            )

    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        if not stripped:
            continue
        wa_match = _WHATSAPP_LINE_RE.match(stripped)
        if wa_match:
            flush_current()
            ts = parse_timestamp_string(
                wa_match.group("date"),
                wa_match.group("time"),
                source="chat_export_header",
            )
            sender = wa_match.group("sender")
            body = wa_match.group("body").strip()
            current_meta = (idx, sender.strip() if sender else None, ts)
            current_msg_lines = [body]
        elif current_meta is not None:
            current_msg_lines.append(stripped)
        else:
            ts = _find_inline_timestamp(stripped, source="line_text")
            segments.append(
                ParsedSegment(
                    segment_index=len(segments),
                    source_reference=f"Line {idx}",
                    text=stripped,
                    event_type=(
                        "message"
                        if category in {"whatsapp_chat", "sms", "email"}
                        else "document_event"
                    ),
                    sender=None,
                    timestamp=ts,
                )
            )

    flush_current()
    return ParsedDocument(
        full_text=text.strip(),
        segments=segments,
        ocr_status="not_applicable",
        ocr_note=None,
    )


def parse_csv_evidence(text: str) -> ParsedDocument:
    reader = csv.DictReader(io.StringIO(text))
    segments: list[ParsedSegment] = []
    rebuilt_lines: list[str] = []

    if reader.fieldnames:
        for row_idx, row in enumerate(reader, start=2):
            row_parts = [f"{k}: {v}" for k, v in row.items() if k and v and str(v).strip()]
            if not row_parts:
                continue
            row_text = " | ".join(row_parts)
            rebuilt_lines.append(row_text)

            ts_candidate = ""
            for key, val in row.items():
                if key and any(tok in key.lower() for tok in ("date", "time", "timestamp")) and val:
                    ts_candidate = str(val).strip()
                    break

            ts = (
                parse_timestamp_string(ts_candidate, None, source="csv_column")
                if ts_candidate
                else _find_inline_timestamp(row_text, source="csv_row")
            )
            segments.append(
                ParsedSegment(
                    segment_index=len(segments),
                    source_reference=f"Row {row_idx}",
                    text=row_text,
                    event_type="transaction",
                    sender=None,
                    timestamp=ts,
                )
            )

    if not segments:
        return parse_text_evidence(text, "structured_csv")

    return ParsedDocument(
        full_text="\n".join(rebuilt_lines),
        segments=segments,
        ocr_status="not_applicable",
        ocr_note=None,
    )


def parse_pdf_evidence(content: bytes) -> ParsedDocument:
    segments: list[ParsedSegment] = []
    page_texts: list[str] = []
    ocr_statuses: list[str] = []
    ocr_notes: list[str] = []

    with pymupdf.open(stream=content, filetype="pdf") as doc:
        for page_num in range(doc.page_count):
            page = doc[page_num]
            text = (page.get_text("text") or "").strip()
            ref_prefix = f"Page {page_num + 1}"

            if len(text) < 25:
                pix = page.get_pixmap(dpi=150)
                ocr_res = extract_text_from_image_bytes(pix.tobytes("png"))
                ocr_statuses.append(ocr_res.status)
                if ocr_res.note:
                    ocr_notes.append(ocr_res.note)
                if ocr_res.text:
                    text = ocr_res.text

            if text:
                page_texts.append(f"[{ref_prefix}]\n{text}")
                for line_idx, line in enumerate(text.splitlines(), start=1):
                    cleaned = line.strip()
                    if not cleaned:
                        continue
                    ts = _find_inline_timestamp(cleaned, source="pdf_text")
                    segments.append(
                        ParsedSegment(
                            segment_index=len(segments),
                            source_reference=f"{ref_prefix}, Line {line_idx}",
                            text=cleaned,
                            event_type="document_event",
                            sender=None,
                            timestamp=ts,
                        )
                    )

    if not ocr_statuses:
        final_ocr_status = "not_applicable"
    elif "completed" in ocr_statuses:
        final_ocr_status = "completed"
    elif "unavailable" in ocr_statuses:
        final_ocr_status = "unavailable"
    else:
        final_ocr_status = "failed"

    return ParsedDocument(
        full_text="\n\n".join(page_texts),
        segments=segments,
        ocr_status=final_ocr_status,
        ocr_note="; ".join(dict.fromkeys(ocr_notes)) if ocr_notes else None,
    )


def parse_evidence_content(
    extension: str, content: bytes, category: str
) -> ParsedDocument:
    if extension == ".txt":
        return parse_text_evidence(decode_text_bytes(content), category)
    if extension == ".csv":
        return parse_csv_evidence(decode_text_bytes(content))
    if extension == ".pdf":
        return parse_pdf_evidence(content)
    if extension in {".jpg", ".jpeg", ".png"}:
        ocr_res = extract_text_from_image_bytes(content)
        segments: list[ParsedSegment] = []
        if ocr_res.text:
            for idx, line in enumerate(ocr_res.text.splitlines(), start=1):
                cleaned = line.strip()
                if not cleaned:
                    continue
                ts = _find_inline_timestamp(cleaned, source="ocr_text")
                segments.append(
                    ParsedSegment(
                        segment_index=len(segments),
                        source_reference=f"OCR Line {idx}",
                        text=cleaned,
                        event_type="document_event",
                        sender=None,
                        timestamp=ts,
                    )
                )
        return ParsedDocument(
            full_text=ocr_res.text,
            segments=segments,
            ocr_status=ocr_res.status,
            ocr_note=ocr_res.note,
        )
    return ParsedDocument(full_text="", segments=[], ocr_status="not_applicable", ocr_note=None)
