from enum import Enum


class BlockStatus(str, Enum):
    ACTIVE = "ACTIVE"
    EXPIRED = "EXPIRED"
    CLOSED = "CLOSED"


class AgentStatus(str, Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"


class AirlineStatus(str, Enum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"


class AllocationStatus(str, Enum):
    ACTIVE = "ACTIVE"
    EXPIRED = "EXPIRED"


class RequestStatus(str, Enum):
    PENDING = "PENDING"
    FULFILLED = "FULFILLED"
    CANCELLED = "CANCELLED"


class RoutingType(str, Enum):
    DIRECT = "DIRECT"
    ONE_STOP = "ONE_STOP"


class UserRole(str, Enum):
    ADMIN = "ADMIN"
    STAFF = "STAFF"


class AuditAction(str, Enum):
    CREATE = "CREATE"
    UPDATE = "UPDATE"
    DELETE = "DELETE"
    FULFILL = "FULFILL"
    CANCEL = "CANCEL"


class AuditEntityType(str, Enum):
    BLOCK = "BLOCK"
    AGENT = "AGENT"
    AIRLINE = "AIRLINE"
    ALLOCATION = "ALLOCATION"
    REQUEST = "REQUEST"
    USER = "USER"
