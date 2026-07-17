import uuid
from datetime import date, datetime, timedelta, time

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.users import require_profile
from app.core.database import get_db
from sqlalchemy import Integer, func

from app.models import IntakeLog, Medication, MedicationSchedule
from app.schemas import MedicationIn, MedicationOut, PrescriptionOCR
from app.services.ai_provider import get_ai_provider

router = APIRouter(prefix="/meds", tags=["meds"])


def _find_med(db: Session, medication_id: str, user_id: str) -> Medication | None:
    try:
        mid = uuid.UUID(medication_id)
        uid = uuid.UUID(user_id)
    except ValueError:
        return None
    return db.scalar(
        select(Medication).where(Medication.id == mid, Medication.user_id == uid)
    )


@router.get("", response_model=list[MedicationOut])
def list_meds(user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    try:
        uid = uuid.UUID(user_id)
    except ValueError:
        return []
    meds = db.scalars(
        select(Medication)
        .where(Medication.user_id == uid)
        .order_by(Medication.created_at.desc())
    ).all()
    result = []
    for m in meds:
        schedules = list(db.scalars(
            select(MedicationSchedule).where(MedicationSchedule.medication_id == m.id)
        ).all())
        counts = db.execute(
            select(
                func.coalesce(func.sum(func.cast(IntakeLog.status == "taken", Integer)), 0),
                func.coalesce(func.sum(func.cast(IntakeLog.status == "missed", Integer)), 0),
            ).where(
                IntakeLog.medication_id == m.id,
                IntakeLog.scheduled_at <= func.now(),
            )
        ).one()
        data = {
            k: getattr(m, k)
            for k in ("id", "user_id", "name", "dose", "frequency_hours", "start_date",
                      "duration_days", "end_date", "notes", "source", "active", "created_at")
        }
        data["schedules"] = schedules
        data["taken_count"] = counts[0] or 0
        data["missed_count"] = counts[1] or 0
        result.append(MedicationOut(**data))
    return result


@router.post("", response_model=MedicationOut)
def create_med(payload: MedicationIn, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    uid = uuid.UUID(user_id)
    end_date = payload.start_date + timedelta(days=payload.duration_days)

    med = Medication(
        user_id=uid,
        name=payload.name,
        dose=payload.dose,
        frequency_hours=payload.frequency_hours,
        start_date=payload.start_date,
        duration_days=payload.duration_days,
        end_date=end_date,
        notes=payload.notes,
    )
    db.add(med)
    db.flush()

    schedule_times = payload.schedules
    if not schedule_times and payload.frequency_hours:
        base = time(8, 0)
        slots = max(1, 24 // payload.frequency_hours)
        schedule_times = [
            type("_", (), {"time_of_day": (datetime.combine(date.today(), base) + timedelta(hours=i * payload.frequency_hours)).time()})()
            for i in range(slots)
        ]
    elif not schedule_times:
        schedule_times = [type("_", (), {"time_of_day": time(8, 0)})()]

    for s in schedule_times:
        db.add(MedicationSchedule(medication_id=med.id, time_of_day=s.time_of_day))

    cursor = datetime.combine(payload.start_date, time(0, 0))
    end_dt = datetime.combine(end_date, time(23, 59))
    while cursor <= end_dt:
        for s in (payload.schedules or [type("_", (), {"time_of_day": time(8, 0)})()]):
            db.add(IntakeLog(
                user_id=uid,
                medication_id=med.id,
                scheduled_at=datetime.combine(cursor.date(), s.time_of_day),
            ))
        cursor += timedelta(days=1)

    db.commit()
    db.refresh(med)
    med.schedules = list(db.scalars(
        select(MedicationSchedule).where(MedicationSchedule.medication_id == med.id)
    ).all())
    return med


@router.put("/{medication_id}", response_model=MedicationOut)
def update_med(medication_id: str, payload: MedicationIn, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    med = _find_med(db, medication_id, user_id)
    if not med:
        raise HTTPException(status_code=404, detail="Medication not found")

    end_date = payload.start_date + timedelta(days=payload.duration_days)
    for field in ("name", "dose", "frequency_hours", "notes"):
        setattr(med, field, getattr(payload, field))
    med.start_date = payload.start_date
    med.duration_days = payload.duration_days
    med.end_date = end_date

    existing = db.scalars(
        select(MedicationSchedule).where(MedicationSchedule.medication_id == med.id)
    ).all()
    for s in existing:
        db.delete(s)
    for s in payload.schedules:
        db.add(MedicationSchedule(medication_id=med.id, time_of_day=s.time_of_day))

    db.commit()
    db.refresh(med)
    med.schedules = list(db.scalars(
        select(MedicationSchedule).where(MedicationSchedule.medication_id == med.id)
    ).all())
    return med


@router.patch("/{medication_id}/toggle")
def toggle_med(medication_id: str, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    med = _find_med(db, medication_id, user_id)
    if not med:
        raise HTTPException(status_code=404, detail="Medication not found")
    med.active = not med.active
    db.commit()
    return {"ok": True, "active": med.active}


@router.delete("/{medication_id}")
def delete_med(medication_id: str, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    med = _find_med(db, medication_id, user_id)
    if med:
        med.active = False
        db.commit()
    return {"ok": True}


@router.post("/ocr", response_model=PrescriptionOCR)
async def prescription_ocr(photo: UploadFile, user_id: str = Depends(require_profile)):
    content = await photo.read()
    return await get_ai_provider().ocr_prescription(content, photo.content_type or "image/jpeg")
