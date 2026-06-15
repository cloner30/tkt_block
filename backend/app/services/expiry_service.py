from datetime import date

from app.models import Allocation, FlightBlock
from app.models.enums import AllocationStatus, BlockStatus


def _block_expiry_date(block: FlightBlock) -> date:
    if block.return_date:
        return block.return_date
    return block.outbound_date


async def run_expiry_sweep() -> dict[str, int]:
    today = date.today()
    blocks_expired = 0
    allocations_expired = 0

    active_blocks = await FlightBlock.find(
        FlightBlock.status == BlockStatus.ACTIVE,
    ).to_list()
    for block in active_blocks:
        if _block_expiry_date(block) < today:
            block.status = BlockStatus.EXPIRED
            await block.save()
            blocks_expired += 1

    active_allocations = await Allocation.find(
        Allocation.status == AllocationStatus.ACTIVE,
    ).to_list()
    for allocation in active_allocations:
        if allocation.hold_until_date < today:
            allocation.status = AllocationStatus.EXPIRED
            await allocation.save()
            allocations_expired += 1

    return {
        "blocks_expired": blocks_expired,
        "allocations_expired": allocations_expired,
    }
