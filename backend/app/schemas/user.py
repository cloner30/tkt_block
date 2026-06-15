from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from app.models.enums import UserRole


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=6)
    role: UserRole = UserRole.STAFF


class UserUpdate(BaseModel):
    role: Optional[UserRole] = None
    password: Optional[str] = Field(default=None, min_length=6)
    is_active: Optional[bool] = None


class UserListResponse(BaseModel):
    username: str
    role: UserRole
    is_active: bool
    created_date: datetime
