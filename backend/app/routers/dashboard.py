from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.auth.dependencies import get_current_active_user
from app.models import User
from app.models.enums import BlockStatus
from app.schemas import DashboardBlockResponse, DashboardSummary
from app.services.dashboard_service import get_dashboard_blocks, get_dashboard_summary

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _parse_status(status: Optional[str]) -> Optional[BlockStatus]:
    if not status or status.upper() == "ALL":
        return None
    return BlockStatus(status.upper())


@router.get("/summary", response_model=DashboardSummary)
async def dashboard_summary(
    city: str | None = None,
    status: Optional[str] = Query("ACTIVE"),
    airline: str | None = None,
    _: User = Depends(get_current_active_user),
):
    return await get_dashboard_summary(city, _parse_status(status), airline)


@router.get("/blocks", response_model=list[DashboardBlockResponse])
async def dashboard_blocks(
    city: str | None = None,
    status: Optional[str] = Query("ACTIVE"),
    airline: str | None = None,
    _: User = Depends(get_current_active_user),
):
    return await get_dashboard_blocks(city, _parse_status(status), airline)


@router.get("/blocks/city/{city}", response_model=list[DashboardBlockResponse])
async def dashboard_blocks_by_city(
    city: str,
    status: Optional[str] = Query("ACTIVE"),
    airline: str | None = None,
    _: User = Depends(get_current_active_user),
):
    return await get_dashboard_blocks(city, _parse_status(status), airline)
