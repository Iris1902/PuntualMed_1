from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import current_user_id
from app.models import FamilyContact, UserProfile
from app.schemas import FamilyContactIn, FamilyContactOut, FamilyContactUpdate, ProfileIn, ProfileOut

router = APIRouter(prefix="/users", tags=["users"])


def require_profile(user_id: str = Depends(current_user_id), db: Session = Depends(get_db)) -> str:
    profile = db.get(UserProfile, user_id)
    if not profile:
        profile = UserProfile(id=user_id)
        db.add(profile)
        db.commit()
    return user_id


@router.get("/me", response_model=ProfileOut)
def me(user_id: str = Depends(current_user_id), db: Session = Depends(get_db)):
    profile = db.get(UserProfile, user_id)
    if profile:
        return profile
    profile = UserProfile(id=user_id)
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.put("/me", response_model=ProfileOut)
def update_me(payload: ProfileIn, user_id: str = Depends(current_user_id), db: Session = Depends(get_db)):
    profile = db.get(UserProfile, user_id) or UserProfile(id=user_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/contacts", response_model=list[FamilyContactOut])
def list_contacts(user_id: str = Depends(current_user_id), db: Session = Depends(get_db)):
    return db.query(FamilyContact).filter(FamilyContact.user_id == user_id).all()


@router.post("/contacts", response_model=FamilyContactOut)
def create_contact(payload: FamilyContactIn, user_id: str = Depends(current_user_id), db: Session = Depends(get_db)):
    count = db.query(FamilyContact).filter(FamilyContact.user_id == user_id).count()
    chat_id = f"phone_{user_id}_{count}"
    contact = FamilyContact(
        user_id=user_id,
        chat_id=chat_id,
        display_name=payload.display_name,
        phone_number=payload.phone_number,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.put("/contacts/{contact_id}", response_model=FamilyContactOut)
def update_contact(contact_id: str, payload: FamilyContactUpdate, user_id: str = Depends(current_user_id), db: Session = Depends(get_db)):
    contact = db.query(FamilyContact).filter(
        FamilyContact.id == contact_id,
        FamilyContact.user_id == user_id,
    ).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contacto no encontrado")
    if payload.display_name is not None:
        contact.display_name = payload.display_name
    if payload.phone_number is not None:
        contact.phone_number = payload.phone_number
    db.commit()
    db.refresh(contact)
    return contact


@router.delete("/contacts/{contact_id}")
def delete_contact(contact_id: str, user_id: str = Depends(current_user_id), db: Session = Depends(get_db)):
    contact = db.query(FamilyContact).filter(
        FamilyContact.id == contact_id,
        FamilyContact.user_id == user_id,
    ).first()
    if not contact:
        raise HTTPException(status_code=404, detail="Contacto no encontrado")
    db.delete(contact)
    db.commit()
    return {"ok": True}
