from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.dependencies import get_current_active_user
from app.models import Agent, Allocation, User
from app.models.enums import AgentStatus, AllocationStatus, AuditAction, AuditEntityType
from app.schemas import AllocationCreate, AllocationResponse, AllocationUpdate
from app.services.allocation_service import (
    check_duplicate_allocation,
    enrich_allocation,
    validate_allocation_seats,
)
from app.services.audit_service import diff_changes, log_audit, snapshot_dict
from app.services.id_generator import generate_id

router = APIRouter(prefix="/api/allocations", tags=["allocations"])


def allocation_to_audit_dict(allocation: Allocation) -> dict:
    return {
        "allocation_id": allocation.allocation_id,
        "block_id": allocation.block_id,
        "agent_id": allocation.agent_id,
        "seats_allocated": allocation.seats_allocated,
        "hold_from_date": allocation.hold_from_date,
        "hold_until_date": allocation.hold_until_date,
        "status": allocation.status,
    }


@router.post("/add", response_model=AllocationResponse, status_code=status.HTTP_201_CREATED)
async def add_allocation(
    body: AllocationCreate,
    current_user: User = Depends(get_current_active_user),
):
    if body.hold_until_date <= body.hold_from_date:
        raise HTTPException(
            status_code=400,
            detail="Hold until date must be after hold from date",
        )

    agent = await Agent.find_one(Agent.agent_id == body.agent_id)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    if agent.status != AgentStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Agent is not active")

    if await check_duplicate_allocation(body.block_id, body.agent_id):
        raise HTTPException(
            status_code=400,
            detail="Agent already allocated to this block",
            headers={"X-Error-Code": "DUPLICATE_ALLOCATION"},
        )

    try:
        await validate_allocation_seats(body.block_id, body.seats_allocated)
    except ValueError as e:
        error = str(e)
        if error.startswith("SEATS_EXCEEDED:"):
            available = error.split(":")[1]
            raise HTTPException(
                status_code=400,
                detail=f"Only {available} seats available",
            )
        if error == "BLOCK_NOT_FOUND":
            raise HTTPException(status_code=404, detail="Block not found")
        if error == "BLOCK_NOT_ACTIVE":
            raise HTTPException(status_code=400, detail="Block is not active")
        raise

    allocation_id = await generate_id("ALO")
    allocation = Allocation(allocation_id=allocation_id, **body.model_dump())
    await allocation.insert()
    await log_audit(
        current_user,
        AuditAction.CREATE,
        AuditEntityType.ALLOCATION,
        allocation.allocation_id,
        f"Allocated {allocation.seats_allocated} seats to {allocation.agent_id} on {allocation.block_id}",
        changes={"snapshot": snapshot_dict(allocation_to_audit_dict(allocation))},
    )
    data = await enrich_allocation(allocation)
    return AllocationResponse(**data)


@router.get("/list", response_model=list[AllocationResponse])
async def list_allocations(_: User = Depends(get_current_active_user)):
    allocations = await Allocation.find_all().sort("-created_date").to_list()
    results = []
    for alloc in allocations:
        data = await enrich_allocation(alloc)
        results.append(AllocationResponse(**data))
    return results


@router.get("/block/{block_id}", response_model=list[AllocationResponse])
async def list_allocations_by_block(
    block_id: str,
    _: User = Depends(get_current_active_user),
):
    allocations = await Allocation.find(
        Allocation.block_id == block_id,
        Allocation.status == AllocationStatus.ACTIVE,
    ).to_list()
    results = []
    for alloc in allocations:
        data = await enrich_allocation(alloc)
        results.append(AllocationResponse(**data))
    return results


@router.get("/agent/{agent_id}", response_model=list[AllocationResponse])
async def list_allocations_by_agent(
    agent_id: str,
    _: User = Depends(get_current_active_user),
):
    allocations = await Allocation.find(
        Allocation.agent_id == agent_id,
        Allocation.status == AllocationStatus.ACTIVE,
    ).to_list()
    results = []
    for alloc in allocations:
        data = await enrich_allocation(alloc)
        results.append(AllocationResponse(**data))
    return results


@router.get("/{allocation_id}", response_model=AllocationResponse)
async def get_allocation(
    allocation_id: str,
    _: User = Depends(get_current_active_user),
):
    allocation = await Allocation.find_one(
        Allocation.allocation_id == allocation_id
    )
    if not allocation:
        raise HTTPException(status_code=404, detail="Allocation not found")
    data = await enrich_allocation(allocation)
    return AllocationResponse(**data)


@router.put("/{allocation_id}/update", response_model=AllocationResponse)
async def update_allocation(
    allocation_id: str,
    body: AllocationUpdate,
    current_user: User = Depends(get_current_active_user),
):
    allocation = await Allocation.find_one(
        Allocation.allocation_id == allocation_id
    )
    if not allocation:
        raise HTTPException(status_code=404, detail="Allocation not found")

    if body.hold_from_date and body.hold_until_date:
        if body.hold_until_date <= body.hold_from_date:
            raise HTTPException(
                status_code=400,
                detail="Hold until date must be after hold from date",
            )

    new_seats = body.seats_allocated or allocation.seats_allocated
    if body.seats_allocated is not None:
        try:
            await validate_allocation_seats(
                allocation.block_id,
                new_seats,
                exclude_allocation_id=allocation_id,
            )
        except ValueError as e:
            error = str(e)
            if error.startswith("SEATS_EXCEEDED:"):
                available = error.split(":")[1]
                raise HTTPException(
                    status_code=400,
                    detail=f"Only {available} seats available (including current allocation)",
                )
            raise

    old_state = allocation_to_audit_dict(allocation)
    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(allocation, key, value)
    await allocation.save()
    changes = diff_changes(old_state, allocation_to_audit_dict(allocation))
    if changes:
        await log_audit(
            current_user,
            AuditAction.UPDATE,
            AuditEntityType.ALLOCATION,
            allocation.allocation_id,
            f"Updated allocation {allocation.allocation_id}",
            changes=changes,
        )
    data = await enrich_allocation(allocation)
    return AllocationResponse(**data)


@router.delete("/{allocation_id}")
async def delete_allocation(
    allocation_id: str,
    current_user: User = Depends(get_current_active_user),
):
    allocation = await Allocation.find_one(
        Allocation.allocation_id == allocation_id
    )
    if not allocation:
        raise HTTPException(status_code=404, detail="Allocation not found")
    snapshot = snapshot_dict(allocation_to_audit_dict(allocation))
    await allocation.delete()
    await log_audit(
        current_user,
        AuditAction.DELETE,
        AuditEntityType.ALLOCATION,
        allocation_id,
        f"Removed allocation {allocation_id} ({snapshot.get('seats_allocated')} seats on {snapshot.get('block_id')})",
        changes={"snapshot": snapshot},
    )
    return {"message": "Allocation removed", "allocation_id": allocation_id}
