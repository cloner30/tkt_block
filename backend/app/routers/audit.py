from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.auth.dependencies import require_admin
from app.models import AuditLog, User
from app.models.enums import AuditAction, AuditEntityType
from app.schemas.audit import AuditLogResponse

router = APIRouter(prefix="/api/audit", tags=["audit"])


def to_audit_response(log: AuditLog) -> AuditLogResponse:
    return AuditLogResponse(
        id=str(log.id),
        action=log.action,
        entity_type=log.entity_type,
        entity_id=log.entity_id,
        username=log.username,
        summary=log.summary,
        changes=log.changes,
        timestamp=log.timestamp,
    )


@router.get("/list", response_model=list[AuditLogResponse])
async def list_audit_logs(
    entity_type: Optional[AuditEntityType] = Query(None),
    action: Optional[AuditAction] = Query(None),
    username: Optional[str] = Query(None),
    entity_id: Optional[str] = Query(None),
    from_date: Optional[datetime] = Query(None),
    to_date: Optional[datetime] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    _: User = Depends(require_admin),
):
    query: dict = {}
    if entity_type:
        query["entity_type"] = entity_type
    if action:
        query["action"] = action
    if username:
        query["username"] = username
    if entity_id:
        query["entity_id"] = entity_id
    if from_date or to_date:
        ts_filter: dict = {}
        if from_date:
            ts_filter["$gte"] = from_date
        if to_date:
            ts_filter["$lte"] = to_date
        query["timestamp"] = ts_filter

    logs = await AuditLog.find(query).sort("-timestamp").limit(limit).to_list()
    return [to_audit_response(log) for log in logs]
