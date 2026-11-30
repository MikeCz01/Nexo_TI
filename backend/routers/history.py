
from datetime import date, datetime, time, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth import get_db
from models import Client, Ticket, TicketEvent, User
from permissions import require_roles
from schemas import HistoryEventResponse


router = APIRouter(prefix="/history", tags=["Historial"])


@router.get("/", response_model=list[HistoryEventResponse])
def get_global_history(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(require_roles("admin", "supervisor"))
    ],
    start_date: Annotated[date | None, Query()] = None,
    end_date: Annotated[date | None, Query()] = None,
    event_type: Annotated[str | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
):
    if start_date and end_date and start_date > end_date:
        from fastapi import HTTPException, status

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La fecha inicial no puede ser posterior a la fecha final",
        )

    query = (
        select(
            TicketEvent.id,
            TicketEvent.ticket_id,
            Ticket.title.label("ticket_title"),
            Client.name.label("client_name"),
            TicketEvent.actor_id,
            User.full_name.label("actor_name"),
            TicketEvent.event_type,
            TicketEvent.old_value,
            TicketEvent.new_value,
            TicketEvent.created_at,
        )
        .join(Ticket, TicketEvent.ticket_id == Ticket.id)
        .join(Client, Ticket.client_id == Client.id)
        .join(User, TicketEvent.actor_id == User.id)
    )

    if start_date:
        query = query.where(
            TicketEvent.created_at >= datetime.combine(
                start_date, time.min
            )
        )

    if end_date:
        query = query.where(
            TicketEvent.created_at < datetime.combine(
                end_date + timedelta(days=1), time.min
            )
        )

    if event_type:
        query = query.where(TicketEvent.event_type == event_type)

    query = query.order_by(
        TicketEvent.created_at.desc(),
        TicketEvent.id.desc(),
    ).limit(limit)

    results = db.execute(query).mappings().all()

    return [
        HistoryEventResponse(**dict(row))
        for row in results
    ]
