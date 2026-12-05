from __future__ import annotations

import json
import logging
import re
from datetime import UTC, datetime
from typing import Any

_SENSITIVE_KEY_PATTERN = re.compile(
    r"(secret|token|password|api_key|service_role|authorization|raw_prompt|evidence_text|snippet)",
    re.IGNORECASE,
)


def redact_dict(payload: dict[str, Any]) -> dict[str, Any]:
    """Strip potentially sensitive keys before emitting structured logs."""
    sanitized: dict[str, Any] = {}
    for key, value in payload.items():
        if _SENSITIVE_KEY_PATTERN.search(key):
            sanitized[key] = "[REDACTED]"
        elif isinstance(value, dict):
            sanitized[key] = redact_dict(value)
        else:
            sanitized[key] = value
    return sanitized


class JsonFormatter(logging.Formatter):
    """Minimal structured JSON log formatter omitting evidence content and credentials."""

    def format(self, record: logging.LogRecord) -> str:
        log_entry: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        extra_meta = getattr(record, "meta", None)
        if isinstance(extra_meta, dict):
            log_entry["meta"] = redact_dict(extra_meta)
        return json.dumps(log_entry, ensure_ascii=True)


def configure_logging(level: str = "INFO") -> None:
    root = logging.getLogger("sakshyasetu")
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    if not root.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JsonFormatter())
        root.addHandler(handler)
    root.propagate = False


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(f"sakshyasetu.{name}")
