from __future__ import annotations

import re
from dataclasses import dataclass

from app.services.extraction.document_parser import ParsedDocument, ParsedSegment
from app.services.normalization.entity_normalizer import (
    is_likely_upi_handle,
    normalize_entity,
)

# Deterministic extraction patterns
_URL_RE = re.compile(r"\b(?:https?|hxxps?)://[^\s<>\"']+", re.IGNORECASE)
_EMAIL_OR_UPI_RE = re.compile(r"\b[A-Za-z0-9._%+\-]{2,64}@[A-Za-z0-9.\-]{2,64}\b")
_PHONE_RE = re.compile(
    r"(?<![A-Za-z0-9])(?:\+?\d{1,3}[\s\-]?)?(?:\(?\d{3,5}\)?[\s\-]?)?\d{5}[\s\-]?\d{5}(?![A-Za-z0-9])"
)
_AMOUNT_RE = re.compile(
    r"(?:(?:₹|Rs\.?|INR|USD|\$|EUR|€)\s*\d[\d,]*(?:\.\d{1,2})?)",
    re.IGNORECASE,
)
_TXN_RE = re.compile(
    r"\b(?:UTR|RRN|TXN(?:\s*ID)?|Transaction(?:\s*ID)?|Ref(?:erence)?(?:\s*No\.?)?|IMPS|NEFT|UPI\s*Ref)"
    r"\s*[:#\-]?\s*([A-Z0-9]{8,28})\b",
    re.IGNORECASE,
)
_IFSC_RE = re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b")
_BANK_ACCT_RE = re.compile(
    r"\b(?:A/C|Acct\.?|Account(?:\s*No\.?)?)\s*[:#\-]?\s*([X*\d\-]{2,22}\d{4})\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class ExtractedCandidate:
    entity_type: str
    raw_value: str
    normalized_value: str
    display_label: str
    source_reference: str
    source_snippet: str
    extraction_method: str
    validation_status: str
    confidence_basis: str
    model_confidence_label: str
    segment_index: int
    metadata: dict[str, str]


def _bound_snippet(text: str, start: int, end: int, radius: int = 85) -> str:
    left = max(0, start - radius)
    right = min(len(text), end + radius)
    excerpt = re.sub(r"\s+", " ", text[left:right]).strip()
    if left > 0:
        excerpt = "..." + excerpt
    if right < len(text):
        excerpt = excerpt + "..."
    return excerpt[:260]


def extract_entities_from_segment(
    segment: ParsedSegment,
    *,
    method: str,
) -> list[ExtractedCandidate]:
    results: list[ExtractedCandidate] = []
    seen_in_segment: set[tuple[str, str]] = set()
    text = segment.text

    def add_candidate(entity_type: str, raw_val: str, start: int, end: int) -> None:
        norm = normalize_entity(entity_type, raw_val)
        key = (entity_type, norm.normalized_value)
        if key in seen_in_segment:
            return
        seen_in_segment.add(key)
        results.append(
            ExtractedCandidate(
                entity_type=entity_type,
                raw_value=raw_val.strip(),
                normalized_value=norm.normalized_value,
                display_label=norm.display_label,
                source_reference=segment.source_reference,
                source_snippet=_bound_snippet(text, start, end),
                extraction_method=method,
                validation_status=norm.validation_status,
                confidence_basis=norm.confidence_basis,
                model_confidence_label="not_applicable",
                segment_index=segment.segment_index,
                metadata=norm.metadata,
            )
        )

    reserved_spans: list[tuple[int, int]] = []

    def overlaps_reserved(start: int, end: int) -> bool:
        return any(not (end <= rs or start >= re_) for rs, re_ in reserved_spans)

    if segment.sender:
        sender_clean = segment.sender.strip()
        if (
            not re.match(r"^\+?\d[\d\s\-]{6,}$", sender_clean)
            and sender_clean.lower() not in {"alert", "system", "notification", "info", "notice"}
        ):
            add_candidate("person_name", sender_clean, 0, min(len(text), 60))

    for match in _URL_RE.finditer(text):
        reserved_spans.append((match.start(), match.end()))
        add_candidate("url", match.group(0), match.start(), match.end())

    for match in _EMAIL_OR_UPI_RE.finditer(text):
        token = match.group(0)
        if is_likely_upi_handle(token):
            reserved_spans.append((match.start(), match.end()))
            add_candidate("upi_id", token, match.start(), match.end())
        elif "." in token.split("@", 1)[1]:
            reserved_spans.append((match.start(), match.end()))
            add_candidate("email", token, match.start(), match.end())

    for match in _AMOUNT_RE.finditer(text):
        reserved_spans.append((match.start(), match.end()))
        add_candidate("amount", match.group(0), match.start(), match.end())

    for match in _TXN_RE.finditer(text):
        reserved_spans.append((match.start(1), match.end(1)))
        add_candidate("transaction_id", match.group(1), match.start(), match.end())

    for match in _IFSC_RE.finditer(text):
        reserved_spans.append((match.start(), match.end()))
        add_candidate("ifsc", match.group(0), match.start(), match.end())

    for match in _BANK_ACCT_RE.finditer(text):
        reserved_spans.append((match.start(1), match.end(1)))
        add_candidate("bank_account", match.group(1), match.start(), match.end())

    for match in _PHONE_RE.finditer(text):
        if overlaps_reserved(match.start(), match.end()):
            continue
        raw_phone = match.group(0).strip()
        digits = re.sub(r"\D", "", raw_phone)
        if 10 <= len(digits) <= 13:
            add_candidate("phone", raw_phone, match.start(), match.end())

    return results


def extract_entities_from_document(doc: ParsedDocument) -> list[ExtractedCandidate]:
    method = "ocr_rule" if doc.ocr_status == "completed" else "deterministic_rule"
    all_candidates: list[ExtractedCandidate] = []
    for segment in doc.segments:
        all_candidates.extend(extract_entities_from_segment(segment, method=method))
    return all_candidates
