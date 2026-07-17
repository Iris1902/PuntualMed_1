from datetime import datetime, timezone
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.users import require_profile
from app.core.database import get_db
from app.models import Medication, Symptom
from app.schemas import SymptomIn, SymptomOut
from app.services.ai_provider import get_ai_provider

router = APIRouter(prefix="/symptoms", tags=["symptoms"])


@router.get("", response_model=list[SymptomOut])
def list_symptoms(user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    return db.scalars(
        select(Symptom).where(Symptom.user_id == user_id).order_by(Symptom.occurred_at.desc())
    ).all()


@router.post("", response_model=SymptomOut)
async def create_symptom(payload: SymptomIn, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    data = payload.model_dump()
    uid = uuid.UUID(user_id)

    symptom = Symptom(
        user_id=uid,
        occurred_at=data.pop("occurred_at") or datetime.now(timezone.utc),
        **data,
    )
    db.add(symptom)
    db.commit()
    db.refresh(symptom)

    try:
        med_name = None
        if symptom.medication_id:
            med = db.get(Medication, symptom.medication_id)
            med_name = med.name if med else None

        analysis = await get_ai_provider().analyze_symptom(
            description=symptom.description,
            severity=symptom.severity,
            medication_name=med_name,
        )
        symptom.ai_analysis = analysis
        db.commit()
    except Exception:
        symptom.ai_analysis = None
        db.commit()

    db.refresh(symptom)
    return symptom
