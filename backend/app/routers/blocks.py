from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth.dependencies import get_current_active_user
from app.models import FlightBlock, User
from app.models.enums import AuditAction, AuditEntityType, BlockStatus, RoutingType
from app.schemas import BlockCreate, BlockResponse, BlockUpdate
from app.services.airline_service import validate_active_airline
from app.services.allocation_service import get_total_allocated_for_block
from app.services.audit_service import diff_changes, log_audit, snapshot_dict
from app.services.block_service import block_to_dict, validate_block_fields
from app.services.id_generator import generate_id
from app.services.time_codec import normalize_block_times, str_to_time

router = APIRouter(prefix="/api/blocks", tags=["blocks"])


def to_block_response(block: FlightBlock) -> BlockResponse:
    return BlockResponse(**block_to_dict(block))


def _validation_error_to_http(exc: ValueError) -> HTTPException:
    msg = str(exc)
    return HTTPException(status_code=400, detail=msg.replace("_", " ").title())


async def check_duplicate_block(body: BlockCreate) -> None:
    existing = await FlightBlock.find_one(
        FlightBlock.route == body.route,
        FlightBlock.outbound_date == body.outbound_date,
        FlightBlock.airline == body.airline,
        FlightBlock.status == BlockStatus.ACTIVE,
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail="A block with the same airline, route, and outbound date already exists",
            headers={"X-Error-Code": "DUPLICATE_BLOCK"},
        )


@router.post("/add", response_model=BlockResponse, status_code=status.HTTP_201_CREATED)
async def add_block(
    body: BlockCreate,
    current_user: User = Depends(get_current_active_user),
):
    await validate_active_airline(body.airline)
    await check_duplicate_block(body)
    block_id = await generate_id("BLK")
    block = FlightBlock(block_id=block_id, **normalize_block_times(body.model_dump()))
    await block.insert()
    await log_audit(
        current_user,
        AuditAction.CREATE,
        AuditEntityType.BLOCK,
        block.block_id,
        f"Created block {block.block_id} ({block.airline} {block.route})",
        changes={"snapshot": snapshot_dict(block_to_dict(block))},
    )
    return to_block_response(block)


@router.get("/list", response_model=list[BlockResponse])
async def list_blocks(
    airline: str | None = Query(None),
    _: User = Depends(get_current_active_user),
):
    if airline:
        blocks = await FlightBlock.find(FlightBlock.airline == airline).sort("+outbound_date").to_list()
    else:
        blocks = await FlightBlock.find_all().sort("+outbound_date").to_list()
    return [to_block_response(b) for b in blocks]


@router.get("/city/{city}", response_model=list[BlockResponse])
async def list_blocks_by_city(city: str, _: User = Depends(get_current_active_user)):
    blocks = await FlightBlock.find(
        FlightBlock.departure_city == city
    ).sort("+outbound_date").to_list()
    return [to_block_response(b) for b in blocks]


@router.get("/{block_id}", response_model=BlockResponse)
async def get_block(block_id: str, _: User = Depends(get_current_active_user)):
    block = await FlightBlock.find_one(FlightBlock.block_id == block_id)
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    return to_block_response(block)


@router.put("/{block_id}/update", response_model=BlockResponse)
async def update_block(
    block_id: str,
    body: BlockUpdate,
    current_user: User = Depends(get_current_active_user),
):
    block = await FlightBlock.find_one(FlightBlock.block_id == block_id)
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    if block.status != BlockStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="Only active blocks can be edited")

    if body.airline is not None:
        await validate_active_airline(body.airline)

    if body.total_seats is not None:
        total_allocated = await get_total_allocated_for_block(block_id)
        if body.total_seats < total_allocated:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot reduce seats below allocated amount ({total_allocated})",
            )

    old_state = block_to_dict(block)
    update_data = normalize_block_times(body.model_dump(exclude_unset=True))
    for key, value in update_data.items():
        setattr(block, key, value)

    if body.return_date is None and "return_date" not in update_data:
        pass
    elif update_data.get("return_date") is None and "return_date" in update_data:
        block.return_routing = None
        block.return_departure_time = None
        block.return_arrival_time = None
        block.return_flight_no = None
        block.return_connection_city = None
        block.return_connection_arrival_time = None
        block.return_connection_departure_time = None
        block.return_flight_no_2 = None
        block.return_route = None

    try:
        validate_block_fields(
            departure_city=block.departure_city,
            arrival_city=block.arrival_city,
            outbound_routing=block.outbound_routing or RoutingType.DIRECT,
            outbound_departure_time=str_to_time(block.outbound_departure_time),
            outbound_arrival_time=str_to_time(block.outbound_arrival_time),
            connection_city=block.connection_city,
            connection_arrival_time=str_to_time(block.connection_arrival_time),
            connection_departure_time=str_to_time(block.connection_departure_time),
            outbound_flight_no_2=block.outbound_flight_no_2,
            return_date=block.return_date,
            return_routing=block.return_routing,
            return_departure_time=str_to_time(block.return_departure_time),
            return_arrival_time=str_to_time(block.return_arrival_time),
            return_connection_city=block.return_connection_city,
            return_connection_arrival_time=str_to_time(block.return_connection_arrival_time),
            return_connection_departure_time=str_to_time(block.return_connection_departure_time),
            return_flight_no=block.return_flight_no,
            return_flight_no_2=block.return_flight_no_2,
            return_route=block.return_route,
            minimum_selling_price=block.minimum_selling_price,
            require_price=False,
            require_outbound_times=False,
        )
    except ValueError as exc:
        raise _validation_error_to_http(exc) from exc

    if block.return_date and block.return_date <= block.outbound_date:
        raise HTTPException(status_code=400, detail="Return date must be after outbound date")

    await block.save()
    changes = diff_changes(old_state, block_to_dict(block))
    if changes:
        await log_audit(
            current_user,
            AuditAction.UPDATE,
            AuditEntityType.BLOCK,
            block.block_id,
            f"Updated block {block.block_id}",
            changes=changes,
        )
    return to_block_response(block)


@router.delete("/{block_id}")
async def delete_block(
    block_id: str,
    current_user: User = Depends(get_current_active_user),
):
    block = await FlightBlock.find_one(FlightBlock.block_id == block_id)
    if not block:
        raise HTTPException(status_code=404, detail="Block not found")
    if block.status == BlockStatus.CLOSED:
        raise HTTPException(status_code=400, detail="Block is already closed")
    block.status = BlockStatus.CLOSED
    await block.save()
    await log_audit(
        current_user,
        AuditAction.DELETE,
        AuditEntityType.BLOCK,
        block.block_id,
        f"Closed block {block.block_id}",
        changes={"snapshot": snapshot_dict(block_to_dict(block))},
    )
    return {"message": "Block closed", "block_id": block_id}
