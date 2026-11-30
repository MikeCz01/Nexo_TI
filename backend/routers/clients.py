from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth import get_db
from models import Client, User
from permissions import require_roles
from pydantic import BaseModel, ConfigDict, Field


router = APIRouter(
    prefix="/clients",
    tags=["Clients"],
)


class ClientCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=30)


class ClientUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=30)


class ClientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str | None
    phone: str | None
    is_active: bool
    created_at: datetime


@router.get(
    "/",
    response_model=list[ClientResponse],
)
def list_clients(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    query = select(Client).order_by(Client.name.asc())

    return db.scalars(query).all()


@router.post(
    "/",
    response_model=ClientResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_client(
    client_data: ClientCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    name = client_data.name.strip()

    if not name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El nombre de la empresa es obligatorio",
        )

    existing_client = db.scalar(
        select(Client).where(Client.name.ilike(name))
    )

    if existing_client:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ya existe una empresa con ese nombre",
        )

    new_client = Client(
        name=name,
        email=str(client_data.email) if client_data.email else None,
        phone=client_data.phone.strip() if client_data.phone else None,
    )

    db.add(new_client)
    db.commit()
    db.refresh(new_client)

    return new_client


@router.patch(
    "/{client_id}",
    response_model=ClientResponse,
)
def update_client(
    client_id: int,
    client_data: ClientUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    client = db.get(Client, client_id)

    if client is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cliente no encontrado",
        )

    update_data = client_data.model_dump(exclude_unset=True)

    if "name" in update_data:
        if update_data["name"] is None or not update_data["name"].strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El nombre de la empresa no puede estar vacío",
            )

        update_data["name"] = update_data["name"].strip()

        existing_client = db.scalar(
            select(Client).where(
                Client.name.ilike(update_data["name"]),
                Client.id != client_id,
            )
        )

        if existing_client:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Ya existe otra empresa con ese nombre",
            )

    if "phone" in update_data and update_data["phone"] is not None:
        update_data["phone"] = update_data["phone"].strip()

    if "email" in update_data and update_data["email"] is not None:
        update_data["email"] = str(update_data["email"])

    for field, value in update_data.items():
        setattr(client, field, value)

    db.commit()
    db.refresh(client)

    return client


@router.patch(
    "/{client_id}/status",
    response_model=ClientResponse,
)
def update_client_status(
    client_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles("admin", "supervisor")
    ),
):
    client = db.get(Client, client_id)

    if client is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Cliente no encontrado",
        )

    client.is_active = not client.is_active

    db.commit()
    db.refresh(client)

    return client
