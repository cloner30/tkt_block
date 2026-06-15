from datetime import datetime
from typing import Optional

from pydantic import BaseModel

from app.models.enums import AuditAction, AuditEntityType


class AuditLogResponse(BaseModel):
    id: str
    action: AuditAction
    entity_type: AuditEntityType
    entity_id: str
    username: str
    summary: str
    changes: Optional[dict] = None
    timestamp: datetime
