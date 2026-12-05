from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.core.logging import redact_dict
from app.models.entities import AuditEvent


def record_audit_event(
    db: Session,
    *,
    user_id: uuid.UUID,
    action: str,
    resource_type: str,
    resource_id: str,
    case_id: uuid.UUID | None = None,
    details: dict[str, Any] | None = None,
) -> AuditEvent:
    """Persist a metadata-only audit record, stripping sensitive keys automatically."""
    safe_details = redact_dict(details or {})
    event = AuditEvent(
        case_id=case_id,
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        details_json=safe_details,
    )
    db.add(event)
    return event
