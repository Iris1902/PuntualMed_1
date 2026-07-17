from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.users import require_profile
from app.core.database import get_db
from app.models import IntakeLog, Medication
from app.schemas import IntakeOut
from app.services.storage import upload_intake_photo

router = APIRouter(prefix="/reminders", tags=["reminders"])


@router.get("/intakes", response_model=list[IntakeOut])
def list_intakes(user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    intakes = db.scalars(
        select(IntakeLog).where(IntakeLog.user_id == user_id).order_by(IntakeLog.scheduled_at.desc())
    ).all()
    result = []
    for intake in intakes:
        med = db.get(Medication, intake.medication_id)
        out = IntakeOut.model_validate(intake)
        out.medication_name = med.name if med else None
        result.append(out)
    return result


@router.get("/intakes/today", response_model=list[IntakeOut])
def today_intakes(user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start.replace(hour=23, minute=59, second=59)
    intakes = db.scalars(
        select(IntakeLog)
        .where(IntakeLog.user_id == user_id, IntakeLog.scheduled_at >= today_start, IntakeLog.scheduled_at <= today_end)
        .order_by(IntakeLog.scheduled_at)
    ).all()
    result = []
    for intake in intakes:
        med = db.get(Medication, intake.medication_id)
        out = IntakeOut.model_validate(intake)
        out.medication_name = med.name if med else None
        result.append(out)
    return result


@router.post("/intakes/{intake_id}/confirm", response_model=IntakeOut)
async def confirm_intake(intake_id: str, photo: UploadFile, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    intake = db.get(IntakeLog, intake_id)
    if not intake or intake.user_id != user_id:
        raise HTTPException(status_code=404, detail="Intake not found")
    photo_url = upload_intake_photo(user_id, intake_id, await photo.read(), photo.content_type or "image/jpeg")
    intake.status = "taken"
    intake.confirmed_at = datetime.now(timezone.utc)
    intake.photo_url = photo_url
    db.commit()
    db.refresh(intake)
    return intake
