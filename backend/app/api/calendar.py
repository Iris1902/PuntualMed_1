from datetime import date, timedelta, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.users import require_profile
from app.core.database import get_db
from app.models import IntakeLog, Symptom
from app.schemas import CalendarDay

router = APIRouter(prefix="/calendar", tags=["calendar"])


@router.get("/day")
def calendar_day(target_date: str, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    from datetime import date as dt_date
    try:
        day = dt_date.fromisoformat(target_date)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid date format, use YYYY-MM-DD")
    next_day = day + timedelta(days=1)
    day_start = datetime.combine(day, datetime.min.time(), tzinfo=timezone.utc)
    day_end = datetime.combine(next_day, datetime.min.time(), tzinfo=timezone.utc)

    intakes = db.scalars(
        select(IntakeLog).where(
            IntakeLog.user_id == user_id,
            IntakeLog.scheduled_at >= day_start,
            IntakeLog.scheduled_at < day_end,
        ).order_by(IntakeLog.scheduled_at)
    ).all()

    symptoms = db.scalars(
        select(Symptom).where(
            Symptom.user_id == user_id,
            Symptom.occurred_at >= day_start,
            Symptom.occurred_at < day_end,
        ).order_by(Symptom.occurred_at.desc())
    ).all()

    return {
        "day": str(day),
        "intakes": [
            {
                "id": str(i.id),
                "medication_name": i.medication.name if i.medication else None,
                "scheduled_at": i.scheduled_at.isoformat(),
                "status": i.status,
                "confirmed_at": i.confirmed_at.isoformat() if i.confirmed_at else None,
            }
            for i in intakes
        ],
        "symptoms": [
            {
                "id": str(s.id),
                "description": s.description,
                "severity": s.severity,
                "occurred_at": s.occurred_at.isoformat(),
            }
            for s in symptoms
        ],
    }


@router.get("", response_model=list[CalendarDay])
def calendar(days: int = 14, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    today = date.today()
    start = today - timedelta(days=days - 1)
    rows: list[CalendarDay] = []
    for offset in range(days):
        day = start + timedelta(days=offset)
        next_day = day + timedelta(days=1)
        day_start = datetime.combine(day, datetime.min.time(), tzinfo=timezone.utc)
        day_end = datetime.combine(next_day, datetime.min.time(), tzinfo=timezone.utc)

        intakes = db.scalars(
            select(IntakeLog).where(
                IntakeLog.user_id == user_id,
                IntakeLog.scheduled_at >= day_start,
                IntakeLog.scheduled_at < day_end,
            )
        ).all()

        symptoms_count = db.scalar(
            select(func.count(Symptom.id)).where(
                Symptom.user_id == user_id,
                Symptom.occurred_at >= day_start,
                Symptom.occurred_at < day_end,
            )
        ) or 0

        taken = sum(1 for item in intakes if item.status == "taken")
        missed = sum(1 for item in intakes if item.status == "missed")
        pending = sum(1 for item in intakes if item.status == "pending")
        total = taken + missed
        rows.append(CalendarDay(
            day=day,
            taken=taken,
            missed=missed,
            pending=pending,
            symptoms=symptoms_count,
            adherence=round((taken / total) * 100) if total else 0,
        ))
    return rows
