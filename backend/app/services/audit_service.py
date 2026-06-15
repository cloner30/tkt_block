from datetime import date, datetime, time
from enum import Enum
from typing import Any, Optional

from app.models import AuditLog, User
from app.models.enums import AuditAction, AuditEntityType


def _serialize_value(value: Any) -> Any:
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, time):
        return value.isoformat()
    if isinstance(value, Enum):
        return value.value
    return value


def diff_changes(old: dict, new: dict) -> dict:
    changes = {}
    all_keys = set(old.keys()) | set(new.keys())
    for key in sorted(all_keys):
        old_val = _serialize_value(old.get(key))
        new_val = _serialize_value(new.get(key))
        if old_val != new_val:
            changes[key] = {"old": old_val, "new": new_val}
    return changes


def snapshot_dict(data: dict, exclude: Optional[set[str]] = None) -> dict:
    exclude = exclude or set()
    return {k: _serialize_value(v) for k, v in data.items() if k not in exclude}


async def log_audit(
    user: User,
    action: AuditAction,
    entity_type: AuditEntityType,
    entity_id: str,
    summary: str,
    changes: Optional[dict] = None,
) -> None:
    entry = AuditLog(
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        username=user.username,
        summary=summary,
        changes=changes,
    )
    await entry.insert()
