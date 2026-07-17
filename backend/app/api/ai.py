import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.users import require_profile
from app.core.database import get_db
from app.models import ChatMessage, IntakeLog, Medication, Symptom
from app.schemas import ChatIn, ChatOut
from app.services.ai_provider import get_ai_provider

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/chat", response_model=ChatOut)
async def chat(payload: ChatIn, user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    uid = uuid.UUID(user_id)
    recent_intakes = db.scalars(
        select(IntakeLog).where(IntakeLog.user_id == uid).order_by(IntakeLog.scheduled_at.desc()).limit(20)
    ).all()
    recent_symptoms = db.scalars(
        select(Symptom).where(Symptom.user_id == uid).order_by(Symptom.occurred_at.desc()).limit(10)
    ).all()

    intake_list = []
    for i in recent_intakes:
        med = db.get(Medication, i.medication_id)
        intake_list.append({
            "scheduled_at": str(i.scheduled_at),
            "status": i.status,
            "medication": med.name if med else "unknown",
        })

    context = {
        "intakes": intake_list,
        "symptoms": [{"description": s.description, "severity": s.severity, "occurred_at": str(s.occurred_at)} for s in recent_symptoms],
    }

    db.add(ChatMessage(user_id=uid, kind="chat", role="user", content=payload.message))
    answer = await get_ai_provider().chat(payload.message, str(context))
    db.add(ChatMessage(user_id=uid, kind="chat", role="assistant", content=answer))
    db.commit()
    return ChatOut(answer=answer)


@router.get("/adherence-summary", response_model=ChatOut)
async def adherence_summary(user_id: str = Depends(require_profile), db: Session = Depends(get_db)):
    return await chat(ChatIn(message="Resume mi adherencia reciente y destaca riesgos."), user_id, db)
