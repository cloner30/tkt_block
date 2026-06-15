from datetime import date, datetime
from typing import Optional

from beanie import Document, Indexed
from pydantic import Field, field_validator

from app.models.enums import (
    AgentStatus,
    AirlineStatus,
    AllocationStatus,
    AuditAction,
    AuditEntityType,
    BlockStatus,
    RequestStatus,
    RoutingType,
    UserRole,
)


class Counter(Document):
    name: str
    seq: int = 0

    class Settings:
        name = "counters"


class User(Document):
    username: Indexed(str, unique=True)
    hashed_password: str
    role: UserRole = UserRole.STAFF
    is_active: bool = True
    must_change_password: bool = False
    created_date: datetime = Field(default_factory=datetime.utcnow)

    @field_validator("role", mode="before")
    @classmethod
    def normalize_role(cls, value):
        if isinstance(value, UserRole):
            return value
        if str(value).upper() == UserRole.ADMIN.value:
            return UserRole.ADMIN
        if str(value).upper() == UserRole.STAFF.value:
            return UserRole.STAFF
        return value

    class Settings:
        name = "users"


class AuditLog(Document):
    action: AuditAction
    entity_type: AuditEntityType
    entity_id: str
    username: str
    summary: str
    changes: Optional[dict] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "audit_logs"
        indexes = [
            [("timestamp", -1)],
            [("entity_type", 1)],
            [("entity_id", 1)],
            [("username", 1)],
        ]


class FlightBlock(Document):
    block_id: Indexed(str, unique=True)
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
    outbound_departure_time: Optional[str] = None
    outbound_arrival_time: Optional[str] = None
    connection_city: Optional[str] = None
    connection_arrival_time: Optional[str] = None
    connection_departure_time: Optional[str] = None
    outbound_flight_no_2: Optional[str] = None
    return_routing: Optional[RoutingType] = None
    return_departure_time: Optional[str] = None
    return_arrival_time: Optional[str] = None
    return_connection_city: Optional[str] = None
    return_connection_arrival_time: Optional[str] = None
    return_connection_departure_time: Optional[str] = None
    return_flight_no_2: Optional[str] = None
    minimum_selling_price: Optional[float] = None
    total_seats: int
    created_date: datetime = Field(default_factory=datetime.utcnow)
    status: BlockStatus = BlockStatus.ACTIVE

    class Settings:
        name = "flight_blocks"


class Airline(Document):
    airline_id: Indexed(str, unique=True)
    airline_name: str
    status: AirlineStatus = AirlineStatus.ACTIVE
    created_date: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "airlines"


class Agent(Document):
    agent_id: Indexed(str, unique=True)
    agent_name: str
    city: str
    phone: str
    email: str
    commission_rate: Optional[float] = None
    status: AgentStatus = AgentStatus.ACTIVE
    created_date: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "agents"


class Allocation(Document):
    allocation_id: Indexed(str, unique=True)
    block_id: str
    agent_id: str
    seats_allocated: int
    hold_from_date: date
    hold_until_date: date
    status: AllocationStatus = AllocationStatus.ACTIVE
    created_date: datetime = Field(default_factory=datetime.utcnow)
    allocation_date: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "allocations"
        indexes = [
            [("block_id", 1), ("agent_id", 1)],
        ]


class AgentRequest(Document):
    request_id: Indexed(str, unique=True)
    agent_id: str
    seats_requested: int
    departure_city: str
    arrival_city: str
    outbound_date: date
    return_date: Optional[date] = None
    hold_from_date: date
    hold_until_date: date
    status: RequestStatus = RequestStatus.PENDING
    block_id: Optional[str] = None
    allocation_id: Optional[str] = None
    notes: Optional[str] = None
    created_date: datetime = Field(default_factory=datetime.utcnow)
    fulfilled_date: Optional[datetime] = None

    class Settings:
        name = "agent_requests"
        indexes = [
            [("status", 1), ("departure_city", 1)],
            [("status", 1), ("agent_id", 1)],
        ]
