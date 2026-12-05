from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

KNOWN_UPI_PSPS = {
    "oksbi",
    "okhdfcbank",
    "okicici",
    "okaxis",
    "ybl",
    "ibl",
    "axl",
    "paytm",
    "upi",
    "apl",
    "fbl",
    "sbi",
    "icici",
    "hdfcbank",
    "barodampay",
    "kotak",
    "pnb",
    "idfcbank",
    "indus",
    "federal",
    "exampleupi",
}

EMAIL_TLDS = {
    "com",
    "org",
    "net",
    "in",
    "edu",
    "gov",
    "co",
    "io",
    "info",
    "biz",
    "me",
    "example",
}

TRACKING_QUERY_PARAMS = {
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
    "fbclid",
    "gclid",
    "mc_cid",
    "mc_eid",
}


@dataclass(frozen=True)
class NormalizedEntityResult:
    normalized_value: str
    display_label: str
    validation_status: str  # valid_format | unverified_format | ambiguous
    confidence_basis: str
    metadata: dict[str, str]


def normalize_phone(raw: str) -> NormalizedEntityResult:
    cleaned = raw.strip()
    digits = re.sub(r"\D", "", cleaned)
    has_plus = cleaned.startswith("+")

    if len(digits) == 10 and digits[0] in "6789":
        norm = f"+91{digits}"
        return NormalizedEntityResult(
            normalized_value=norm,
            display_label=norm,
            validation_status="valid_format",
            confidence_basis="rule:indian_10_digit_mobile",
            metadata={"country_code": "+91", "last4": digits[-4:]},
        )
    if len(digits) == 11 and digits.startswith("0") and digits[1] in "6789":
        norm = f"+91{digits[1:]}"
        return NormalizedEntityResult(
            normalized_value=norm,
            display_label=norm,
            validation_status="valid_format",
            confidence_basis="rule:indian_leading_zero_mobile",
            metadata={"country_code": "+91", "last4": digits[-4:]},
        )
    if len(digits) == 12 and digits.startswith("91") and digits[2] in "6789":
        norm = f"+{digits}"
        return NormalizedEntityResult(
            normalized_value=norm,
            display_label=norm,
            validation_status="valid_format",
            confidence_basis="rule:indian_e164_mobile",
            metadata={"country_code": "+91", "last4": digits[-4:]},
        )
    if 7 <= len(digits) <= 15 and len(set(digits)) > 1:
        norm = f"+{digits}" if has_plus or len(digits) > 10 else digits
        return NormalizedEntityResult(
            normalized_value=norm,
            display_label=norm,
            validation_status="valid_format" if has_plus else "unverified_format",
            confidence_basis="rule:generic_phone_digits",
            metadata={"last4": digits[-4:]},
        )
    return NormalizedEntityResult(
        normalized_value=cleaned,
        display_label=cleaned,
        validation_status="unverified_format",
        confidence_basis="rule:unverified_phone_length",
        metadata={},
    )


def is_likely_upi_handle(handle: str) -> bool:
    lowered = handle.strip().lower()
    if "@" not in lowered:
        return False
    local, psp = lowered.split("@", 1)
    if not local or not psp or "." in psp:
        # Real UPI VPA handles almost never have a dot in PSP suffix (unlike emails)
        return psp in KNOWN_UPI_PSPS
    if psp in KNOWN_UPI_PSPS:
        return True
    last_part = psp.rsplit(".", 1)[-1]
    return last_part not in EMAIL_TLDS


def normalize_upi(raw: str) -> NormalizedEntityResult:
    lowered = raw.strip().lower().rstrip(".,;:")
    if "@" not in lowered:
        return NormalizedEntityResult(
            normalized_value=lowered,
            display_label=lowered,
            validation_status="unverified_format",
            confidence_basis="rule:invalid_upi_missing_at",
            metadata={},
        )
    local, psp = lowered.split("@", 1)
    valid_chars = bool(re.match(r"^[a-z0-9._-]{2,64}$", local)) and bool(
        re.match(r"^[a-z0-9.-]{2,32}$", psp)
    )
    if not valid_chars:
        return NormalizedEntityResult(
            normalized_value=lowered,
            display_label=lowered,
            validation_status="unverified_format",
            confidence_basis="rule:unverified_upi_characters",
            metadata={"psp": psp},
        )
    is_known_psp = psp in KNOWN_UPI_PSPS
    return NormalizedEntityResult(
        normalized_value=lowered,
        display_label=lowered,
        validation_status="valid_format" if is_known_psp else "ambiguous",
        confidence_basis="rule:known_upi_psp" if is_known_psp else "rule:generic_vpa_format",
        metadata={"psp": psp},
    )


def normalize_email(raw: str) -> NormalizedEntityResult:
    lowered = raw.strip().lower().rstrip(".,;:")
    valid = bool(re.match(r"^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,12}$", lowered))
    domain = lowered.split("@", 1)[1] if "@" in lowered else ""
    return NormalizedEntityResult(
        normalized_value=lowered,
        display_label=lowered,
        validation_status="valid_format" if valid else "unverified_format",
        confidence_basis="rule:rfc_email_pattern" if valid else "rule:unverified_email",
        metadata={"domain": domain},
    )


def normalize_url(raw: str) -> NormalizedEntityResult:
    cleaned = raw.strip().rstrip(".,;:!?)\"'")
    if cleaned.lower().startswith("hxxp://"):
        cleaned = "http://" + cleaned[7:]
    elif cleaned.lower().startswith("hxxps://"):
        cleaned = "https://" + cleaned[8:]
    elif not re.match(r"^https?://", cleaned, re.IGNORECASE):
        cleaned = "https://" + cleaned

    parsed = urlsplit(cleaned)
    host = (parsed.hostname or "").lower()
    if not host or "." not in host:
        return NormalizedEntityResult(
            normalized_value=cleaned,
            display_label=cleaned,
            validation_status="unverified_format",
            confidence_basis="rule:unverified_url_host",
            metadata={},
        )

    port_suffix = f":{parsed.port}" if parsed.port else ""
    filtered_query = [
        (k, v) for k, v in parse_qsl(parsed.query, keep_blank_values=True)
        if k.lower() not in TRACKING_QUERY_PARAMS
    ]
    normalized_path = parsed.path or ""
    if normalized_path == "/":
        normalized_path = ""
    norm = urlunsplit(
        (
            parsed.scheme.lower(),
            f"{host}{port_suffix}",
            normalized_path,
            urlencode(filtered_query),
            "",
        )
    )
    return NormalizedEntityResult(
        normalized_value=norm,
        display_label=norm,
        validation_status="valid_format",
        confidence_basis="rule:normalized_http_url",
        metadata={"host": host},
    )


def normalize_amount(raw: str) -> NormalizedEntityResult:
    cleaned = raw.strip()
    currency = "INR"
    if "$" in cleaned or "USD" in cleaned.upper():
        currency = "USD"
    elif "EUR" in cleaned.upper() or "€" in cleaned:
        currency = "EUR"

    num_match = re.search(r"(\d[\d,]*(?:\.\d{1,2})?)", cleaned)
    if not num_match:
        return NormalizedEntityResult(
            normalized_value=cleaned,
            display_label=cleaned,
            validation_status="unverified_format",
            confidence_basis="rule:unparsed_amount",
            metadata={},
        )
    numeric_str = num_match.group(1).replace(",", "")
    try:
        value = float(numeric_str)
        norm = f"{currency} {value:.2f}"
        display = f"{currency} {value:,.2f}"
        return NormalizedEntityResult(
            normalized_value=norm,
            display_label=display,
            validation_status="valid_format",
            confidence_basis="rule:currency_amount_parser",
            metadata={"currency": currency},
        )
    except ValueError:
        return NormalizedEntityResult(
            normalized_value=cleaned,
            display_label=cleaned,
            validation_status="unverified_format",
            confidence_basis="rule:unparsed_amount",
            metadata={},
        )


def normalize_transaction_id(raw: str) -> NormalizedEntityResult:
    cleaned = re.sub(r"\s+", "", raw.strip()).upper()
    valid = bool(re.match(r"^[A-Z0-9]{8,28}$", cleaned)) and any(c.isdigit() for c in cleaned)
    return NormalizedEntityResult(
        normalized_value=cleaned,
        display_label=cleaned,
        validation_status="valid_format" if valid else "unverified_format",
        confidence_basis="rule:alnum_txn_reference" if valid else "rule:unverified_txn_ref",
        metadata={},
    )


def normalize_ifsc(raw: str) -> NormalizedEntityResult:
    cleaned = re.sub(r"\s+", "", raw.strip()).upper()
    valid = bool(re.match(r"^[A-Z]{4}0[A-Z0-9]{6}$", cleaned))
    return NormalizedEntityResult(
        normalized_value=cleaned,
        display_label=cleaned,
        validation_status="valid_format" if valid else "unverified_format",
        confidence_basis="rule:rbi_ifsc_pattern" if valid else "rule:unverified_ifsc",
        metadata={},
    )


def normalize_bank_account(raw: str) -> NormalizedEntityResult:
    cleaned = re.sub(r"[\s-]+", "", raw.strip()).upper()
    digits = re.sub(r"\D", "", cleaned)
    is_masked = "X" in cleaned or "*" in cleaned
    if is_masked and len(digits) >= 4:
        norm = f"MASKED-{digits[-4:]}"
        return NormalizedEntityResult(
            normalized_value=norm,
            display_label=cleaned,
            validation_status="ambiguous",
            confidence_basis="rule:masked_account_last4",
            metadata={"last4": digits[-4:], "masked": "true"},
        )
    if 9 <= len(digits) <= 18:
        return NormalizedEntityResult(
            normalized_value=digits,
            display_label=digits,
            validation_status="valid_format",
            confidence_basis="rule:bank_account_9_18_digits",
            metadata={"last4": digits[-4:], "masked": "false"},
        )
    return NormalizedEntityResult(
        normalized_value=cleaned,
        display_label=cleaned,
        validation_status="unverified_format",
        confidence_basis="rule:unverified_bank_account",
        metadata={},
    )


def normalize_person_name(raw: str) -> NormalizedEntityResult:
    cleaned = re.sub(r"\s+", " ", raw.strip())
    titled = cleaned.title()
    valid = len(cleaned) >= 2 and bool(re.search(r"[A-Za-z]", cleaned))
    return NormalizedEntityResult(
        normalized_value=cleaned.lower(),
        display_label=titled,
        validation_status="valid_format" if valid else "unverified_format",
        confidence_basis="rule:display_name_or_sender",
        metadata={},
    )


def normalize_entity(entity_type: str, raw_value: str) -> NormalizedEntityResult:
    if entity_type == "phone":
        return normalize_phone(raw_value)
    if entity_type == "upi_id":
        return normalize_upi(raw_value)
    if entity_type == "email":
        return normalize_email(raw_value)
    if entity_type == "url":
        return normalize_url(raw_value)
    if entity_type == "amount":
        return normalize_amount(raw_value)
    if entity_type == "transaction_id":
        return normalize_transaction_id(raw_value)
    if entity_type == "ifsc":
        return normalize_ifsc(raw_value)
    if entity_type == "bank_account":
        return normalize_bank_account(raw_value)
    if entity_type == "person_name":
        return normalize_person_name(raw_value)
    cleaned = re.sub(r"\s+", " ", raw_value.strip())
    return NormalizedEntityResult(
        normalized_value=cleaned.lower(),
        display_label=cleaned,
        validation_status="unverified_format",
        confidence_basis="rule:generic_text_entity",
        metadata={},
    )
