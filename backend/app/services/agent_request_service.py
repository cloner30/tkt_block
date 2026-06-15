from datetime import date, datetime, timedelta
from typing import Optional

from app.models import Agent, AgentRequest, Allocation, FlightBlock
from app.models.enums import AgentStatus, BlockStatus, RequestStatus
from app.constants import VALID_CITIES
from app.services.allocation_service import (
    check_duplicate_allocation,
    get_available_seats_for_block,
    validate_allocation_seats,
)
from app.services.id_generator import generate_id
from app.services.time_codec import str_to_time


def validate_request_dates(
    hold_from_date: date,
    hold_until_date: date,
) -> None:
    if hold_until_date <= hold_from_date:
        raise ValueError("INVALID_HOLD_DATES")


def validate_cities(departure_city: str, arrival_city: str) -> None:
    if departure_city not in VALID_CITIES:
        raise ValueError(f"INVALID_DEPARTURE_CITY:{departure_city}")
    if arrival_city not in VALID_CITIES:
        raise ValueError(f"INVALID_ARRIVAL_CITY:{arrival_city}")
    if departure_city == arrival_city:
        raise ValueError("SAME_CITIES")


async def check_duplicate_pending_request(
    agent_id: str,
    departure_city: str,
    arrival_city: str,
    outbound_date: date,
    exclude_request_id: Optional[str] = None,
) -> bool:
    existing = await AgentRequest.find_one(
        AgentRequest.agent_id == agent_id,
        AgentRequest.departure_city == departure_city,
        AgentRequest.arrival_city == arrival_city,
        AgentRequest.outbound_date == outbound_date,
        AgentRequest.status == RequestStatus.PENDING,
    )
    if existing and existing.request_id != exclude_request_id:
        return True
    return False


async def enrich_request(request: AgentRequest) -> dict:
    agent = await Agent.find_one(Agent.agent_id == request.agent_id)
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
        "created_date": request.created_date,
        "fulfilled_date": request.fulfilled_date,
        "agent_name": agent.agent_name if agent else None,
        "agent_city": agent.city if agent else None,
        "agent_phone": agent.phone if agent else None,
    }


async def get_pending_summaries(
    city_filter: Optional[str] = None,
) -> dict:
    pending = await AgentRequest.find(
        AgentRequest.status == RequestStatus.PENDING,
    ).to_list()

    agent_city_map: dict[str, dict] = {}
    departure_city_map: dict[str, dict] = {}

    for req in pending:
        agent = await Agent.find_one(Agent.agent_id == req.agent_id)
        agent_city = agent.city if agent else "Unknown"

        if not city_filter or agent_city == city_filter:
            if agent_city not in agent_city_map:
                agent_city_map[agent_city] = {"pending_requests": 0, "total_seats_requested": 0}
            agent_city_map[agent_city]["pending_requests"] += 1
            agent_city_map[agent_city]["total_seats_requested"] += req.seats_requested

        if not city_filter or req.departure_city == city_filter:
            dep_city = req.departure_city
            if dep_city not in departure_city_map:
                departure_city_map[dep_city] = {"pending_requests": 0, "total_seats_requested": 0}
            departure_city_map[dep_city]["pending_requests"] += 1
            departure_city_map[dep_city]["total_seats_requested"] += req.seats_requested

    by_agent_city = [
        {
            "city": city,
            "pending_requests": data["pending_requests"],
            "total_seats_requested": data["total_seats_requested"],
        }
        for city, data in sorted(agent_city_map.items())
    ]
    by_departure_city = [
        {
            "city": city,
            "pending_requests": data["pending_requests"],
            "total_seats_requested": data["total_seats_requested"],
        }
        for city, data in sorted(departure_city_map.items())
    ]

    total_pending = sum(d["pending_requests"] for d in agent_city_map.values())
    total_seats = sum(d["total_seats_requested"] for d in agent_city_map.values())

    if city_filter:
        filtered_ids: set[str] = set()
        filtered_seats = 0
        for req in pending:
            agent = await Agent.find_one(Agent.agent_id == req.agent_id)
            agent_city = agent.city if agent else "Unknown"
            if agent_city == city_filter or req.departure_city == city_filter:
                if req.request_id not in filtered_ids:
                    filtered_ids.add(req.request_id)
                    filtered_seats += req.seats_requested
        total_pending = len(filtered_ids)
        total_seats = filtered_seats

    return {
        "total_pending_requests": total_pending,
        "total_seats_requested": total_seats,
        "by_agent_city": by_agent_city,
        "by_departure_city": by_departure_city,
    }


async def get_matching_blocks(
    request: AgentRequest,
    date_tolerance_days: int = 7,
) -> list[dict]:
    blocks = await FlightBlock.find(
        FlightBlock.status == BlockStatus.ACTIVE,
    ).sort("+outbound_date").to_list()

    min_date = request.outbound_date - timedelta(days=date_tolerance_days)
    max_date = request.outbound_date + timedelta(days=date_tolerance_days)

    results = []
    for block in blocks:
        available = await get_available_seats_for_block(block)
        is_match = (
            block.departure_city == request.departure_city
            and block.arrival_city == request.arrival_city
            and min_date <= block.outbound_date <= max_date
        )
        results.append({
            "block_id": block.block_id,
            "airline": block.airline,
            "route": block.route,
            "departure_city": block.departure_city,
            "arrival_city": block.arrival_city,
            "outbound_date": block.outbound_date,
            "return_date": block.return_date,
            "return_route": block.return_route,
            "return_routing": block.return_routing,
            "return_connection_city": block.return_connection_city,
            "outbound_routing": block.outbound_routing,
            "outbound_departure_time": str_to_time(block.outbound_departure_time),
            "outbound_arrival_time": str_to_time(block.outbound_arrival_time),
            "minimum_selling_price": block.minimum_selling_price,
            "total_seats": block.total_seats,
            "available_seats": available,
            "is_match": is_match,
        })

    results.sort(key=lambda b: (not b["is_match"], b["outbound_date"]))
    return results


async def fulfill_request(request: AgentRequest, block_id: str) -> AgentRequest:
    if request.status != RequestStatus.PENDING:
        raise ValueError("REQUEST_NOT_PENDING")

    agent = await Agent.find_one(Agent.agent_id == request.agent_id)
    if not agent:
        raise ValueError("AGENT_NOT_FOUND")
    if agent.status != AgentStatus.ACTIVE:
        raise ValueError("AGENT_NOT_ACTIVE")

    block = await FlightBlock.find_one(FlightBlock.block_id == block_id)
    if not block:
        raise ValueError("BLOCK_NOT_FOUND")
    if block.status != BlockStatus.ACTIVE:
        raise ValueError("BLOCK_NOT_ACTIVE")

    if await check_duplicate_allocation(block_id, request.agent_id):
        raise ValueError("DUPLICATE_ALLOCATION")

    await validate_allocation_seats(block_id, request.seats_requested)

    allocation_id = await generate_id("ALO")
    allocation = Allocation(
        allocation_id=allocation_id,
        block_id=block_id,
        agent_id=request.agent_id,
        seats_allocated=request.seats_requested,
        hold_from_date=request.hold_from_date,
        hold_until_date=request.hold_until_date,
    )
    await allocation.insert()

    request.status = RequestStatus.FULFILLED
    request.block_id = block_id
    request.allocation_id = allocation_id
    request.fulfilled_date = datetime.utcnow()
    await request.save()

    return request
