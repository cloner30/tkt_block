from typing import Optional

from app.models import Agent, Allocation, FlightBlock
from app.models.enums import AllocationStatus, BlockStatus
from app.schemas import AgentAllocationSummary, DashboardBlockResponse, DashboardSummary
from app.services.time_codec import str_to_time


async def get_dashboard_blocks(
    city: str | None = None,
    status: Optional[BlockStatus] = BlockStatus.ACTIVE,
    airline: str | None = None,
) -> list[DashboardBlockResponse]:
    filters = []
    if city:
        filters.append(FlightBlock.departure_city == city)
    if status:
        filters.append(FlightBlock.status == status)
    if airline:
        filters.append(FlightBlock.airline == airline)

    if filters:
        query = FlightBlock.find(*filters)
    else:
        query = FlightBlock.find()

    blocks = await query.sort("+outbound_date").to_list()

    results = []
    for block in blocks:
        allocations = await Allocation.find(
            Allocation.block_id == block.block_id,
            Allocation.status == AllocationStatus.ACTIVE,
        ).to_list()

        agents_allocated = []
        total_allocated = 0
        for alloc in allocations:
            agent = await Agent.find_one(Agent.agent_id == alloc.agent_id)
            if agent:
                agents_allocated.append(
                    AgentAllocationSummary(
                        agent_id=agent.agent_id,
                        agent_name=agent.agent_name,
                        seats=alloc.seats_allocated,
                    )
                )
            total_allocated += alloc.seats_allocated

        results.append(
            DashboardBlockResponse(
                block_id=block.block_id,
                airline=block.airline,
                route=block.route,
                departure_city=block.departure_city,
                arrival_city=block.arrival_city,
                departure_date=block.outbound_date,
                return_date=block.return_date,
                return_route=block.return_route,
                return_routing=block.return_routing,
                return_connection_city=block.return_connection_city,
                outbound_routing=block.outbound_routing,
                outbound_departure_time=str_to_time(block.outbound_departure_time),
                outbound_arrival_time=str_to_time(block.outbound_arrival_time),
                minimum_selling_price=block.minimum_selling_price,
                total_seats=block.total_seats,
                total_allocated=total_allocated,
                available=block.total_seats - total_allocated,
                status=block.status,
                agents_allocated=agents_allocated,
            )
        )
    return results


async def get_dashboard_summary(
    city: str | None = None,
    status: Optional[BlockStatus] = BlockStatus.ACTIVE,
    airline: str | None = None,
) -> DashboardSummary:
    blocks_data = await get_dashboard_blocks(city, status, airline)
    return DashboardSummary(
        total_blocks=len(blocks_data),
        total_seats=sum(b.total_seats for b in blocks_data),
        total_allocated=sum(b.total_allocated for b in blocks_data),
        total_available=sum(b.available for b in blocks_data),
    )
