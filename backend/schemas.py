
from datetime import datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
)


# ==========================================
# ESQUEMAS DE USUARIOS
# ==========================================

class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    client_id: int = Field(gt=0)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()

        if "@" not in value or value.startswith("@") or value.endswith("@"):
            raise ValueError("El correo electrónico no es válido")

        return value


class UserAdminCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    role_id: int = Field(gt=0)
    client_id: int | None = Field(default=None, gt=0)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        value = value.strip().lower()

        if "@" not in value or value.startswith("@") or value.endswith("@"):
            raise ValueError("El correo electrónico no es válido")

        return value


class UserAdminUpdate(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=150,
    )
    email: str | None = Field(
        default=None,
        min_length=5,
        max_length=255,
    )
    role_id: int | None = Field(default=None, gt=0)
    client_id: int | None = Field(default=None, gt=0)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        if value is None:
            return None

        value = value.strip().lower()

        if "@" not in value or value.startswith("@") or value.endswith("@"):
            raise ValueError("El correo electrónico no es válido")

        return value

class UserPasswordReset(BaseModel):
    new_password: str = Field(min_length=8, max_length=128)

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int | None
    role_id: int
    full_name: str
    email: str
    is_active: bool


# ==========================================
# ESQUEMAS DE TICKETS
# ==========================================

class TicketCreate(BaseModel):
    title: str = Field(min_length=5, max_length=150)
    description: str = Field(min_length=10, max_length=5000)
    priority: Literal["low", "medium", "high"] = "medium"


class TicketStatusUpdate(BaseModel):
    status: Literal["open", "in_progress", "resolved", "closed"]


class TicketResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    created_by: int
    assigned_to: int | None
    technician_name: str | None
    title: str
    description: str
    status: str
    priority: str
    created_at: datetime
    updated_at: datetime


class TicketEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_id: int
    actor_id: int
    event_type: str
    old_value: str | None
    new_value: str | None
    created_at: datetime


class HistoryEventResponse(BaseModel):
    id: int
    ticket_id: int
    ticket_title: str
    client_name: str
    actor_id: int
    actor_name: str
    event_type: str
    old_value: str | None
    new_value: str | None
    created_at: datetime
