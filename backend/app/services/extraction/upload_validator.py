from __future__ import annotations

import csv
import hashlib
import io
import re
from dataclasses import dataclass
from pathlib import Path

import pymupdf
from PIL import Image, UnidentifiedImageError

from app.core.exceptions import ValidationError

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".pdf", ".txt", ".csv"}


@dataclass(frozen=True)
class ValidatedUpload:
    safe_filename: str
    extension: str
    verified_mime_type: str
    byte_size: int
    sha256_hash: str
    page_count: int | None
    image_dimensions: tuple[int, int] | None


def sanitize_display_filename(raw_filename: str | None) -> str:
    base = Path(raw_filename or "evidence.bin").name
    cleaned = re.sub(r"[^A-Za-z0-9._\- ]+", "_", base).strip(" .")
    if not cleaned:
        cleaned = "evidence_file"
    return cleaned[:180]


def validate_upload_bytes(
    raw_filename: str | None,
    content: bytes,
    max_upload_bytes: int,
) -> ValidatedUpload:
    if not content:
        raise ValidationError("Uploaded file is empty", code="empty_file")
    if len(content) > max_upload_bytes:
        raise ValidationError(
            f"File exceeds maximum allowed upload limit ({max_upload_bytes // (1024 * 1024)} MB)",
            code="file_too_large",
        )

    safe_name = sanitize_display_filename(raw_filename)
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_EXTENSIONS))
        raise ValidationError(
            f"Unsupported file type '{ext}'. Allowed types: {allowed}",
            code="unsupported_file_type",
        )

    sha256_digest = hashlib.sha256(content).hexdigest()
    page_count: int | None = None
    dimensions: tuple[int, int] | None = None

    if ext in {".jpg", ".jpeg"}:
        if not content.startswith(b"\xff\xd8\xff"):
            raise ValidationError("Invalid JPEG file signature", code="invalid_file_signature")
        dimensions = _verify_image_bytes(content, expected_formats={"JPEG"})
        verified_mime = "image/jpeg"
    elif ext == ".png":
        if not content.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValidationError("Invalid PNG file signature", code="invalid_file_signature")
        dimensions = _verify_image_bytes(content, expected_formats={"PNG"})
        verified_mime = "image/png"
    elif ext == ".pdf":
        if b"%PDF-" not in content[:1024]:
            raise ValidationError("Invalid PDF file header", code="invalid_file_signature")
        page_count = _verify_pdf_bytes(content)
        verified_mime = "application/pdf"
    elif ext == ".csv":
        _verify_csv_bytes(content)
        verified_mime = "text/csv"
    else:  # .txt
        _verify_text_bytes(content)
        verified_mime = "text/plain"

    return ValidatedUpload(
        safe_filename=safe_name,
        extension=ext,
        verified_mime_type=verified_mime,
        byte_size=len(content),
        sha256_hash=sha256_digest,
        page_count=page_count,
        image_dimensions=dimensions,
    )


def _verify_image_bytes(content: bytes, expected_formats: set[str]) -> tuple[int, int]:
    try:
        with Image.open(io.BytesIO(content)) as img:
            fmt = (img.format or "").upper()
            if fmt not in expected_formats:
                raise ValidationError(
                    "Image file contents do not match declared extension",
                    code="invalid_file_signature",
                )
            width, height = img.size
            img.verify()
            if width <= 0 or height <= 0:
                raise ValidationError("Invalid image dimensions", code="corrupt_image")
            return width, height
    except (UnidentifiedImageError, OSError) as exc:
        raise ValidationError("Unable to decode image file", code="corrupt_image") from exc


def _verify_pdf_bytes(content: bytes) -> int:
    try:
        with pymupdf.open(stream=content, filetype="pdf") as doc:
            if doc.needs_pass:
                raise ValidationError(
                    "Password-protected PDF files are not supported",
                    code="encrypted_pdf",
                )
            if doc.page_count < 1:
                raise ValidationError("PDF contains zero pages", code="empty_pdf")
            return int(doc.page_count)
    except ValidationError:
        raise
    except Exception as exc:
        raise ValidationError("Corrupt or unreadable PDF document", code="corrupt_pdf") from exc


def decode_text_bytes(content: bytes) -> str:
    if b"\x00" in content[:4096]:
        raise ValidationError(
            "Binary data detected inside text evidence upload",
            code="invalid_text_payload",
        )
    for encoding in ("utf-8-sig", "utf-8", "utf-16", "latin-1"):
        try:
            return content.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise ValidationError(
        "Unable to decode text file with supported encodings", code="invalid_text"
    )


def _verify_text_bytes(content: bytes) -> None:
    text = decode_text_bytes(content)
    if not text.strip():
        raise ValidationError("Text file contains no readable content", code="empty_file")


def _verify_csv_bytes(content: bytes) -> None:
    text = decode_text_bytes(content)
    lines = [line for line in text.splitlines() if line.strip()]
    if not lines:
        raise ValidationError("CSV file contains no rows", code="empty_file")
    reader = csv.reader(io.StringIO(text))
    rows = list(reader)
    if not rows or all(len(row) == 0 for row in rows):
        raise ValidationError("CSV structure could not be parsed", code="invalid_csv")
