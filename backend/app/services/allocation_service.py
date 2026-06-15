from typing import Optional

from app.models import Agent, Allocation, FlightBlock
from app.models.enums import AllocationStatus, BlockStatus


async def get_total_allocated_for_block(block_id: str) -> int:
    allocations = await Allocation.find(
        Allocation.block_id == block_id,
        Allocation.status == AllocationStatus.ACTIVE,
    ).to_list()
    return sum(a.seats_allocated for a in allocations)


async def get_available_seats_for_block(block: FlightBlock) -> int:
    total_allocated = await get_total_allocated_for_block(block.block_id)
    return block.total_seats - total_allocated


async def validate_allocation_seats(
    block_id: str,
    new_seats: int,
    exclude_allocation_id: Optional[str] = None,
) -> tuple[FlightBlock, int]:
    block = await FlightBlock.find_one(FlightBlock.block_id == block_id)
    if not block:
        raise ValueError("BLOCK_NOT_FOUND")
    if block.status != BlockStatus.ACTIVE:
        raise ValueError("BLOCK_NOT_ACTIVE")

    allocations = await Allocation.find(
        Allocation.block_id == block_id,
        Allocation.status == AllocationStatus.ACTIVE,
    ).to_list()

    current_total = sum(
        a.seats_allocated
        for a in allocations
        if a.allocation_id != exclude_allocation_id
    )

    available = block.total_seats - current_total
    if new_seats > available:
        raise ValueError(f"SEATS_EXCEEDED:{available}")

    return block, available


async def check_duplicate_allocation(block_id: str, agent_id: str) -> bool:
    existing = await Allocation.find_one(
        Allocation.block_id == block_id,
        Allocation.agent_id == agent_id,
        Allocation.status == AllocationStatus.ACTIVE,
    )
    return existing is not None


async def enrich_allocation(allocation: Allocation) -> dict:
    agent = await Agent.find_one(Agent.agent_id == allocation.agent_id)
    return {
        "allocation_id": allocation.allocation_id,
        "block_id": allocation.block_id,
        "agent_id": allocation.agent_id,
        "seats_allocated": allocation.seats_allocated,
        "hold_from_date": allocation.hold_from_date,
        "hold_until_date": allocation.hold_until_date,
        "status": allocation.status,
        "created_date": allocation.created_date,
        "allocation_date": allocation.allocation_date,
        "available_seats": allocation.seats_allocated,
        "agent_name": agent.agent_name if agent else None,
        "agent_city": agent.city if agent else None,
        "agent_phone": agent.phone if agent else None,
    }
