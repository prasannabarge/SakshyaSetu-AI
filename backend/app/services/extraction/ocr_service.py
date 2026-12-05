from __future__ import annotations

import io
import shutil
from dataclasses import dataclass
from pathlib import Path

import pytesseract
from PIL import Image


@dataclass(frozen=True)
class OcrResult:
    status: str  # completed | unavailable | failed | not_applicable
    text: str
    note: str | None = None


def find_tesseract_binary() -> str | None:
    found = shutil.which("tesseract")
    if found:
        return found
    for candidate in (
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        "/usr/bin/tesseract",
        "/usr/local/bin/tesseract",
    ):
        if Path(candidate).exists():
            return candidate
    return None


def extract_text_from_image_bytes(content: bytes) -> OcrResult:
    tesseract_path = find_tesseract_binary()
    if not tesseract_path:
        return OcrResult(
            status="unavailable",
            text="",
            note=(
                "Local Tesseract OCR binary is not installed on this server. "
                "Install Tesseract or enable Gemini AI extraction for screenshot analysis."
            ),
        )

    pytesseract.pytesseract.tesseract_cmd = tesseract_path
    try:
        with Image.open(io.BytesIO(content)) as img:
            rgb_img = img.convert("RGB")
            extracted = pytesseract.image_to_string(rgb_img) or ""
        cleaned = extracted.strip()
        return OcrResult(
            status="completed",
            text=cleaned,
            note=None if cleaned else "OCR completed but detected no legible text.",
        )
    except Exception:
        return OcrResult(
            status="failed",
            text="",
            note="Local OCR encountered an error decoding this image.",
        )
