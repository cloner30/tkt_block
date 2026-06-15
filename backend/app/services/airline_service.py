from fastapi import HTTPException

from app.models import Airline
from app.models.enums import AirlineStatus


async def validate_active_airline(airline_name: str) -> None:
    airline = await Airline.find_one(
        Airline.airline_name == airline_name,
        Airline.status == AirlineStatus.ACTIVE,
    )
    if not airline:
        raise HTTPException(status_code=400, detail="Invalid or inactive airline")
