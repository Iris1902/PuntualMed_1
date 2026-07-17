from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import FamilyContact, UserProfile

router = APIRouter(prefix="/telegram", tags=["telegram"])


@router.post("/webhook")
async def telegram_webhook(request: Request, db: Session = Depends(get_db)):
    update = await request.json()
    message = update.get("message") or {}
    text = message.get("text") or ""
    chat_id = str((message.get("chat") or {}).get("id") or "")
    if text.startswith("/start ") and chat_id:
        user_id = text.replace("/start ", "", 1).strip()
        profile = db.get(UserProfile, user_id)
        if profile:
            existing = db.query(FamilyContact).filter(
                FamilyContact.user_id == user_id,
                FamilyContact.chat_id == chat_id,
            ).first()
            if not existing:
                db.add(FamilyContact(user_id=user_id, chat_id=chat_id, display_name=message.get("from", {}).get("first_name")))
                db.commit()
            return {"linked": True}
    return {"ok": True}
