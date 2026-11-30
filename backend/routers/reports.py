
from datetime import date, datetime, time, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from auth import get_db
from models import Client, Ticket, User
from permissions import require_roles


router = APIRouter(prefix="/reports", tags=["Reportes"])


@router.get("/summary")
def get_reports_summary(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        User, Depends(require_roles("admin", "supervisor"))
    ],
    start_date: Annotated[date | None, Query()] = None,
    end_date: Annotated[date | None, Query()] = None,
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La fecha inicial no puede ser posterior a la fecha final",
        )

    filters = []

    if start_date:
        filters.append(
            Ticket.created_at >= datetime.combine(start_date, time.min)
        )

    if end_date:
        filters.append(
            Ticket.created_at < datetime.combine(
                end_date + timedelta(days=1),
                time.min,
            )
        )

    base_query = select(Ticket).where(*filters)

    total = db.scalar(
        select(func.count(Ticket.id)).where(*filters)
    ) or 0

    status_query = (
        select(Ticket.status, func.count(Ticket.id))
        .where(*filters)
        .group_by(Ticket.status)
    )

    priority_query = (
        select(Ticket.priority, func.count(Ticket.id))
        .where(*filters)
        .group_by(Ticket.priority)
    )

    technician_query = (
        select(
            User.id,
            User.full_name,
            func.count(Ticket.id).label("total"),
        )
        .select_from(Ticket)
        .outerjoin(User, Ticket.assigned_to == User.id)
        .where(*filters)
        .group_by(User.id, User.full_name)
        .order_by(func.count(Ticket.id).desc())
    )

    client_query = (
        select(
            Client.id,
            Client.name,
            func.count(Ticket.id).label("total"),
        )
        .select_from(Ticket)
        .join(Client, Ticket.client_id == Client.id)
        .where(*filters)
        .group_by(Client.id, Client.name)
        .order_by(func.count(Ticket.id).desc())
    )

    daily_query = (
        select(
            func.date(Ticket.created_at).label("day"),
            func.count(Ticket.id).label("total"),
        )
        .where(*filters)
        .group_by(func.date(Ticket.created_at))
        .order_by(func.date(Ticket.created_at))
    )

    status_results = db.execute(status_query).all()
    priority_results = db.execute(priority_query).all()
    technician_results = db.execute(technician_query).all()
    client_results = db.execute(client_query).all()
    daily_results = db.execute(daily_query).all()

    return {
        "total": total,
        "by_status": {
            name: count for name, count in status_results
        },
        "by_priority": {
            name: count for name, count in priority_results
        },
        "by_technician": [
            {
                "technician_id": technician_id,
                "technician_name": technician_name or "Sin asignar",
                "total": count,
            }
            for technician_id, technician_name, count in technician_results
        ],
        "by_client": [
            {
                "client_id": client_id,
                "client_name": client_name,
                "total": count,
            }
            for client_id, client_name, count in client_results
        ],
        "by_day": [
            {
                "date": day.isoformat(),
                "total": count,
            }
            for day, count in daily_results
        ],
        "filters": {
            "start_date": start_date.isoformat() if start_date else None,
            "end_date": end_date.isoformat() if end_date else None,
        },
    }
