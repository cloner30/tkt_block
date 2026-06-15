from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.dependencies import get_current_active_user
from app.models import Airline, User
from app.models.enums import AirlineStatus, AuditAction, AuditEntityType
from app.schemas import AirlineCreate, AirlineResponse, AirlineUpdate
from app.services.audit_service import diff_changes, log_audit, snapshot_dict
from app.services.id_generator import generate_id

router = APIRouter(prefix="/api/airlines", tags=["airlines"])


def airline_to_audit_dict(airline: Airline) -> dict:
    return {
        "airline_id": airline.airline_id,
        "airline_name": airline.airline_name,
        "status": airline.status,
    }


def to_airline_response(airline: Airline) -> AirlineResponse:
    return AirlineResponse(
        airline_id=airline.airline_id,
        airline_name=airline.airline_name,
        status=airline.status,
        created_date=airline.created_date,
    )


@router.post("/add", response_model=AirlineResponse, status_code=status.HTTP_201_CREATED)
async def add_airline(
    body: AirlineCreate,
    current_user: User = Depends(get_current_active_user),
):
    existing = await Airline.find_one(Airline.airline_name == body.airline_name)
    if existing:
        raise HTTPException(status_code=409, detail="Airline name already exists")
    airline_id = await generate_id("ALN")
    airline = Airline(airline_id=airline_id, **body.model_dump())
    await airline.insert()
    await log_audit(
        current_user,
        AuditAction.CREATE,
        AuditEntityType.AIRLINE,
        airline.airline_id,
        f"Created airline {airline.airline_id} ({airline.airline_name})",
        changes={"snapshot": snapshot_dict(airline_to_audit_dict(airline))},
    )
    return to_airline_response(airline)


@router.get("/list", response_model=list[AirlineResponse])
async def list_airlines(_: User = Depends(get_current_active_user)):
    airlines = await Airline.find_all().sort("+airline_name").to_list()
    return [to_airline_response(a) for a in airlines]


@router.get("/{airline_id}", response_model=AirlineResponse)
async def get_airline(airline_id: str, _: User = Depends(get_current_active_user)):
    airline = await Airline.find_one(Airline.airline_id == airline_id)
    if not airline:
        raise HTTPException(status_code=404, detail="Airline not found")
    return to_airline_response(airline)


@router.put("/{airline_id}/update", response_model=AirlineResponse)
async def update_airline(
    airline_id: str,
    body: AirlineUpdate,
    current_user: User = Depends(get_current_active_user),
):
    airline = await Airline.find_one(Airline.airline_id == airline_id)
    if not airline:
        raise HTTPException(status_code=404, detail="Airline not found")
    if body.airline_name and body.airline_name != airline.airline_name:
        existing = await Airline.find_one(Airline.airline_name == body.airline_name)
        if existing:
            raise HTTPException(status_code=409, detail="Airline name already exists")
    old_state = airline_to_audit_dict(airline)
    update_data = body.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(airline, key, value)
    await airline.save()
    changes = diff_changes(old_state, airline_to_audit_dict(airline))
    if changes:
        await log_audit(
            current_user,
            AuditAction.UPDATE,
            AuditEntityType.AIRLINE,
            airline.airline_id,
            f"Updated airline {airline.airline_id} ({airline.airline_name})",
            changes=changes,
        )
    return to_airline_response(airline)


@router.delete("/{airline_id}")
async def delete_airline(
    airline_id: str,
    current_user: User = Depends(get_current_active_user),
):
    airline = await Airline.find_one(Airline.airline_id == airline_id)
    if not airline:
        raise HTTPException(status_code=404, detail="Airline not found")
    airline.status = AirlineStatus.INACTIVE
    await airline.save()
    await log_audit(
        current_user,
        AuditAction.DELETE,
        AuditEntityType.AIRLINE,
        airline.airline_id,
        f"Deactivated airline {airline.airline_id} ({airline.airline_name})",
        changes={"snapshot": snapshot_dict(airline_to_audit_dict(airline))},
    )
    return {"message": "Airline deactivated", "airline_id": airline_id}
