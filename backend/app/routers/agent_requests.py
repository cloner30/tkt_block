from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth.dependencies import get_current_active_user
from app.models import Agent, AgentRequest, FlightBlock, User
from app.models.enums import AgentStatus, AuditAction, AuditEntityType, RequestStatus
from app.schemas import (
    AgentRequestCreate,
    AgentRequestResponse,
    AgentRequestUpdate,
    FulfillRequestBody,
    MatchingBlockResponse,
    RequestSummaryResponse,
)
from app.services.agent_request_service import (
    check_duplicate_pending_request,
    enrich_request,
    fulfill_request,
    get_matching_blocks,
    get_pending_summaries,
    validate_cities,
    validate_request_dates,
)
from app.services.audit_service import diff_changes, log_audit, snapshot_dict
from app.services.id_generator import generate_id

router = APIRouter(prefix="/api/requests", tags=["agent-requests"])


def request_to_audit_dict(request: AgentRequest) -> dict:
    return {
        "request_id": request.request_id,
        "agent_id": request.agent_id,
        "seats_requested": request.seats_requested,
        "departure_city": request.departure_city,
        "arrival_city": request.arrival_city,
        "outbound_date": request.outbound_date,
        "return_date": request.return_date,
        "hold_from_date": request.hold_from_date,
        "hold_until_date": request.hold_until_date,
        "status": request.status,
        "block_id": request.block_id,
        "allocation_id": request.allocation_id,
        "notes": request.notes,
    }


def _handle_value_error(error: ValueError) -> None:
    msg = str(error)
    if msg == "INVALID_HOLD_DATES":
        raise HTTPException(
            status_code=400,
            detail="Hold until date must be after hold from date",
        )
    if msg.startswith("INVALID_DEPARTURE_CITY:"):
        raise HTTPException(status_code=400, detail="Invalid departure city")
    if msg.startswith("INVALID_ARRIVAL_CITY:"):
        raise HTTPException(status_code=400, detail="Invalid arrival city")
    if msg == "SAME_CITIES":
        raise HTTPException(
            status_code=400,
            detail="Departure and arrival cities must be different",
        )
    if msg == "REQUEST_NOT_PENDING":
        raise HTTPException(status_code=400, detail="Request is not pending")
    if msg == "AGENT_NOT_FOUND":
        raise HTTPException(status_code=404, detail="Agent not found")
    if msg == "AGENT_NOT_ACTIVE":
        raise HTTPException(status_code=400, detail="Agent is not active")
    if msg == "BLOCK_NOT_FOUND":
        raise HTTPException(status_code=404, detail="Block not found")
    if msg == "BLOCK_NOT_ACTIVE":
        raise HTTPException(status_code=400, detail="Block is not active")
    if msg == "DUPLICATE_ALLOCATION":
        raise HTTPException(
            status_code=400,
            detail="Agent already allocated to this block",
            headers={"X-Error-Code": "DUPLICATE_ALLOCATION"},
        )
    if msg.startswith("SEATS_EXCEEDED:"):
        available = msg.split(":")[1]
        raise HTTPException(
            status_code=400,
            detail=f"Only {available} seats available",
            headers={"X-Error-Code": "SEATS_EXCEEDED"},
        )
    raise


@router.post("/add", response_model=AgentRequestResponse, status_code=status.HTTP_201_CREATED)
async def add_request(
    body: AgentRequestCreate,
    current_user: User = Depends(get_current_active_user),
):
    try:
        validate_request_dates(body.hold_from_date, body.hold_until_date)
        validate_cities(body.departure_city, body.arrival_city)
    except ValueError as e:
        _handle_value_error(e)

    agent = await Agent.find_one(Agent.agent_id == body.agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    if agent.status != AgentStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Agent is not active")

    if await check_duplicate_pending_request(
        body.agent_id,
        body.departure_city,
        body.arrival_city,
        body.outbound_date,
    ):
        raise HTTPException(
            status_code=400,
            detail="A pending request already exists for this agent, route, and date",
            headers={"X-Error-Code": "DUPLICATE_REQUEST"},
        )

    request_id = await generate_id("REQ")
    request = AgentRequest(request_id=request_id, **body.model_dump())
    await request.insert()
    await log_audit(
        current_user,
        AuditAction.CREATE,
        AuditEntityType.REQUEST,
        request.request_id,
        f"Created request {request.request_id} for {request.agent_id} ({request.seats_requested} seats)",
        changes={"snapshot": snapshot_dict(request_to_audit_dict(request))},
    )
    data = await enrich_request(request)
    return AgentRequestResponse(**data)


@router.get("/summary", response_model=RequestSummaryResponse)
async def request_summary(
    city: Optional[str] = Query(None),
    _: User = Depends(get_current_active_user),
):
    data = await get_pending_summaries(city_filter=city)
    return RequestSummaryResponse(**data)


@router.get("/list", response_model=list[AgentRequestResponse])
async def list_requests(
    status_filter: Optional[RequestStatus] = Query(None, alias="status"),
    agent_city: Optional[str] = Query(None),
    departure_city: Optional[str] = Query(None),
    airline: Optional[str] = Query(None),
    _: User = Depends(get_current_active_user),
):
    query = AgentRequest.find()
    if status_filter:
        query = AgentRequest.find(AgentRequest.status == status_filter)

    requests = await query.sort("-created_date").to_list()
    results = []
    for req in requests:
        data = await enrich_request(req)
        if agent_city and data.get("agent_city") != agent_city:
            continue
        if departure_city and req.departure_city != departure_city:
            continue
        if airline:
            if req.block_id:
                block = await FlightBlock.find_one(FlightBlock.block_id == req.block_id)
                if not block or block.airline != airline:
                    continue
            else:
                matching = await get_matching_blocks(req)
                if not any(b["airline"] == airline for b in matching):
                    continue
        results.append(AgentRequestResponse(**data))
    return results


@router.get("/{request_id}", response_model=AgentRequestResponse)
async def get_request(
    request_id: str,
    _: User = Depends(get_current_active_user),
):
    request = await AgentRequest.find_one(AgentRequest.request_id == request_id)
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    data = await enrich_request(request)
    return AgentRequestResponse(**data)


@router.get("/{request_id}/matching-blocks", response_model=list[MatchingBlockResponse])
async def matching_blocks(
    request_id: str,
    _: User = Depends(get_current_active_user),
):
    request = await AgentRequest.find_one(AgentRequest.request_id == request_id)
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    blocks = await get_matching_blocks(request)
    return [MatchingBlockResponse(**b) for b in blocks]


@router.put("/{request_id}/update", response_model=AgentRequestResponse)
async def update_request(
    request_id: str,
    body: AgentRequestUpdate,
    current_user: User = Depends(get_current_active_user),
):
    request = await AgentRequest.find_one(AgentRequest.request_id == request_id)
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    if request.status != RequestStatus.PENDING:
        raise HTTPException(status_code=400, detail="Only pending requests can be edited")

    hold_from = body.hold_from_date or request.hold_from_date
    hold_until = body.hold_until_date or request.hold_until_date
    try:
        validate_request_dates(hold_from, hold_until)
    except ValueError as e:
        _handle_value_error(e)

    dep_city = body.departure_city or request.departure_city
    arr_city = body.arrival_city or request.arrival_city
    outbound = body.outbound_date or request.outbound_date
    try:
        validate_cities(dep_city, arr_city)
    except ValueError as e:
        _handle_value_error(e)

    if await check_duplicate_pending_request(
        request.agent_id,
        dep_city,
        arr_city,
        outbound,
        exclude_request_id=request_id,
    ):
        raise HTTPException(
            status_code=400,
            detail="A pending request already exists for this agent, route, and date",
            headers={"X-Error-Code": "DUPLICATE_REQUEST"},
        )

    old_state = request_to_audit_dict(request)
    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(request, key, value)
    await request.save()
    changes = diff_changes(old_state, request_to_audit_dict(request))
    if changes:
        await log_audit(
            current_user,
            AuditAction.UPDATE,
            AuditEntityType.REQUEST,
            request.request_id,
            f"Updated request {request.request_id}",
            changes=changes,
        )
    data = await enrich_request(request)
    return AgentRequestResponse(**data)


@router.post("/{request_id}/fulfill", response_model=AgentRequestResponse)
async def fulfill_agent_request(
    request_id: str,
    body: FulfillRequestBody,
    current_user: User = Depends(get_current_active_user),
):
    request = await AgentRequest.find_one(AgentRequest.request_id == request_id)
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")

    try:
        request = await fulfill_request(request, body.block_id)
    except ValueError as e:
        _handle_value_error(e)

    await log_audit(
        current_user,
        AuditAction.FULFILL,
        AuditEntityType.REQUEST,
        request.request_id,
        f"Fulfilled request {request.request_id} with block {body.block_id}",
        changes={
            "snapshot": snapshot_dict(request_to_audit_dict(request)),
            "block_id": body.block_id,
        },
    )
    data = await enrich_request(request)
    return AgentRequestResponse(**data)


@router.post("/{request_id}/cancel", response_model=AgentRequestResponse)
async def cancel_request(
    request_id: str,
    current_user: User = Depends(get_current_active_user),
):
    request = await AgentRequest.find_one(AgentRequest.request_id == request_id)
    if not request:
        raise HTTPException(status_code=404, detail="Request not found")
    if request.status != RequestStatus.PENDING:
        raise HTTPException(status_code=400, detail="Only pending requests can be cancelled")

    request.status = RequestStatus.CANCELLED
    await request.save()
    await log_audit(
        current_user,
        AuditAction.CANCEL,
        AuditEntityType.REQUEST,
        request.request_id,
        f"Cancelled request {request.request_id}",
        changes={"snapshot": snapshot_dict(request_to_audit_dict(request))},
    )
    data = await enrich_request(request)
    return AgentRequestResponse(**data)
