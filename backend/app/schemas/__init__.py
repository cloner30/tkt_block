from datetime import date, datetime, time
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, model_validator

from app.constants import VALID_CITIES
from app.models.enums import (
    AgentStatus,
    AirlineStatus,
    AllocationStatus,
    BlockStatus,
    RequestStatus,
    RoutingType,
)


# Auth
class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    username: str
    role: str
    is_active: bool = True
    must_change_password: bool = False


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8)


# Flight Blocks
class BlockCreate(BaseModel):
    airline: str
    route: str
    departure_city: str
    arrival_city: str
    outbound_date: date
    return_date: Optional[date] = None
    return_route: Optional[str] = None
    outbound_flight_no: str
    return_flight_no: Optional[str] = None
    outbound_routing: RoutingType = RoutingType.DIRECT
    outbound_departure_time: time
    outbound_arrival_time: time
    connection_city: Optional[str] = None
    connection_arrival_time: Optional[time] = None
    connection_departure_time: Optional[time] = None
    outbound_flight_no_2: Optional[str] = None
    return_routing: Optional[RoutingType] = None
    return_departure_time: Optional[time] = None
    return_arrival_time: Optional[time] = None
    return_connection_city: Optional[str] = None
    return_connection_arrival_time: Optional[time] = None
    return_connection_departure_time: Optional[time] = None
    return_flight_no_2: Optional[str] = None
    minimum_selling_price: float = Field(gt=0)
    total_seats: int = Field(gt=0)

    @model_validator(mode="after")
    def validate_block(self) -> "BlockCreate":
        from app.services.block_service import validate_block_fields

        if self.return_date and self.return_date <= self.outbound_date:
            raise ValueError("Return date must be after outbound date")
        validate_block_fields(
            departure_city=self.departure_city,
            arrival_city=self.arrival_city,
            outbound_routing=self.outbound_routing,
            outbound_departure_time=self.outbound_departure_time,
            outbound_arrival_time=self.outbound_arrival_time,
            connection_city=self.connection_city,
            connection_arrival_time=self.connection_arrival_time,
            connection_departure_time=self.connection_departure_time,
            outbound_flight_no_2=self.outbound_flight_no_2,
            return_date=self.return_date,
            return_routing=self.return_routing,
            return_departure_time=self.return_departure_time,
            return_arrival_time=self.return_arrival_time,
            return_connection_city=self.return_connection_city,
            return_connection_arrival_time=self.return_connection_arrival_time,
            return_connection_departure_time=self.return_connection_departure_time,
            return_flight_no=self.return_flight_no,
            return_flight_no_2=self.return_flight_no_2,
            return_route=self.return_route,
            minimum_selling_price=self.minimum_selling_price,
            require_price=True,
            require_outbound_times=True,
            require_return_route=bool(self.return_date),
        )
        return self


class BlockUpdate(BaseModel):
    airline: Optional[str] = None
    route: Optional[str] = None
    departure_city: Optional[str] = None
    arrival_city: Optional[str] = None
    outbound_date: Optional[date] = None
    return_date: Optional[date] = None
    return_route: Optional[str] = None
    outbound_flight_no: Optional[str] = None
    return_flight_no: Optional[str] = None
    outbound_routing: Optional[RoutingType] = None
    outbound_departure_time: Optional[time] = None
    outbound_arrival_time: Optional[time] = None
    connection_city: Optional[str] = None
    connection_arrival_time: Optional[time] = None
    connection_departure_time: Optional[time] = None
    outbound_flight_no_2: Optional[str] = None
    return_routing: Optional[RoutingType] = None
    return_departure_time: Optional[time] = None
    return_arrival_time: Optional[time] = None
    return_connection_city: Optional[str] = None
    return_connection_arrival_time: Optional[time] = None
    return_connection_departure_time: Optional[time] = None
    return_flight_no_2: Optional[str] = None
    minimum_selling_price: Optional[float] = Field(default=None, gt=0)
    total_seats: Optional[int] = Field(default=None, gt=0)
    status: Optional[BlockStatus] = None


class BlockResponse(BaseModel):
    block_id: str
    airline: str
    route: str
    departure_city: str
    arrival_city: str
    outbound_date: date
    return_date: Optional[date]
    return_route: Optional[str]
    outbound_flight_no: str
    return_flight_no: Optional[str]
    outbound_routing: RoutingType
    outbound_departure_time: Optional[time]
    outbound_arrival_time: Optional[time]
    connection_city: Optional[str]
    connection_arrival_time: Optional[time]
    connection_departure_time: Optional[time]
    outbound_flight_no_2: Optional[str]
    return_routing: Optional[RoutingType]
    return_departure_time: Optional[time]
    return_arrival_time: Optional[time]
    return_connection_city: Optional[str]
    return_connection_arrival_time: Optional[time]
    return_connection_departure_time: Optional[time]
    return_flight_no_2: Optional[str]
    minimum_selling_price: Optional[float]
    total_seats: int
    created_date: datetime
    status: BlockStatus


# Airlines
class AirlineCreate(BaseModel):
    airline_name: str


class AirlineUpdate(BaseModel):
    airline_name: Optional[str] = None
    status: Optional[AirlineStatus] = None


class AirlineResponse(BaseModel):
    airline_id: str
    airline_name: str
    status: AirlineStatus
    created_date: datetime


# Agents
class AgentCreate(BaseModel):
    agent_name: str
    city: str
    phone: str
    email: EmailStr


class AgentUpdate(BaseModel):
    agent_name: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    commission_rate: Optional[float] = None
    status: Optional[AgentStatus] = None


class AgentResponse(BaseModel):
    agent_id: str
    agent_name: str
    city: str
    phone: str
    email: str
    commission_rate: Optional[float]
    status: AgentStatus
    created_date: datetime


# Allocations
class AllocationCreate(BaseModel):
    block_id: str
    agent_id: str
    seats_allocated: int = Field(gt=0)
    hold_from_date: date
    hold_until_date: date


class AllocationUpdate(BaseModel):
    seats_allocated: Optional[int] = Field(default=None, gt=0)
    hold_from_date: Optional[date] = None
    hold_until_date: Optional[date] = None
    status: Optional[AllocationStatus] = None


class AllocationResponse(BaseModel):
    allocation_id: str
    block_id: str
    agent_id: str
    seats_allocated: int
    hold_from_date: date
    hold_until_date: date
    status: AllocationStatus
    created_date: datetime
    allocation_date: datetime
    available_seats: Optional[int] = None
    agent_name: Optional[str] = None
    agent_city: Optional[str] = None
    agent_phone: Optional[str] = None


# Dashboard
class AgentAllocationSummary(BaseModel):
    agent_id: str
    agent_name: str
    seats: int


class DashboardBlockResponse(BaseModel):
    block_id: str
    airline: str
    route: str
    departure_city: str
    arrival_city: str
    departure_date: date
    return_date: Optional[date]
    return_route: Optional[str]
    return_routing: Optional[RoutingType]
    return_connection_city: Optional[str]
    outbound_routing: RoutingType
    outbound_departure_time: Optional[time]
    outbound_arrival_time: Optional[time]
    minimum_selling_price: Optional[float]
    total_seats: int
    total_allocated: int
    available: int
    status: BlockStatus
    agents_allocated: list[AgentAllocationSummary]


class DashboardSummary(BaseModel):
    total_blocks: int
    total_seats: int
    total_allocated: int
    total_available: int


class ErrorResponse(BaseModel):
    detail: str
    code: Optional[str] = None


# Agent Requests


class AgentRequestCreate(BaseModel):
    agent_id: str
    seats_requested: int = Field(gt=0)
    departure_city: str
    arrival_city: str
    outbound_date: date
    return_date: Optional[date] = None
    hold_from_date: date
    hold_until_date: date
    notes: Optional[str] = None


class AgentRequestUpdate(BaseModel):
    seats_requested: Optional[int] = Field(default=None, gt=0)
    departure_city: Optional[str] = None
    arrival_city: Optional[str] = None
    outbound_date: Optional[date] = None
    return_date: Optional[date] = None
    hold_from_date: Optional[date] = None
    hold_until_date: Optional[date] = None
    notes: Optional[str] = None


class AgentRequestResponse(BaseModel):
    request_id: str
    agent_id: str
    seats_requested: int
    departure_city: str
    arrival_city: str
    outbound_date: date
    return_date: Optional[date]
    hold_from_date: date
    hold_until_date: date
    status: RequestStatus
    block_id: Optional[str]
    allocation_id: Optional[str]
    notes: Optional[str]
    created_date: datetime
    fulfilled_date: Optional[datetime]
    agent_name: Optional[str] = None
    agent_city: Optional[str] = None
    agent_phone: Optional[str] = None


class FulfillRequestBody(BaseModel):
    block_id: str


class CityRequirementSummary(BaseModel):
    city: str
    pending_requests: int
    total_seats_requested: int


class RequestSummaryResponse(BaseModel):
    total_pending_requests: int
    total_seats_requested: int
    by_agent_city: list[CityRequirementSummary]
    by_departure_city: list[CityRequirementSummary]


class MatchingBlockResponse(BaseModel):
    block_id: str
    airline: str
    route: str
    departure_city: str
    arrival_city: str
    outbound_date: date
    return_date: Optional[date]
    return_route: Optional[str]
    return_routing: Optional[RoutingType]
    return_connection_city: Optional[str]
    outbound_routing: RoutingType
    outbound_departure_time: Optional[time]
    outbound_arrival_time: Optional[time]
    minimum_selling_price: Optional[float]
    total_seats: int
    available_seats: int
    is_match: bool
