from datetime import date, datetime, time
from uuid import uuid4

from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text, Time, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class UserProfile(Base):
    __tablename__ = "profiles"

    id: Mapped[str] = mapped_column(UUID, primary_key=True)
    full_name: Mapped[str | None] = mapped_column(String)
    expo_push_token: Mapped[str | None] = mapped_column(String)
    reminders_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    vibration_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    alert_family_minutes: Mapped[int] = mapped_column(Integer, default=10)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Medication(Base):
    __tablename__ = "medications"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=uuid4)
    user_id: Mapped[str] = mapped_column(UUID, ForeignKey("profiles.id"), index=True)
    name: Mapped[str] = mapped_column(String)
    dose: Mapped[str] = mapped_column(String)
    frequency_hours: Mapped[int | None] = mapped_column(Integer)
    start_date: Mapped[date] = mapped_column(Date)
    duration_days: Mapped[int] = mapped_column(Integer)
    end_date: Mapped[date] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(String)
    source: Mapped[str] = mapped_column(String, default="manual")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    schedules: Mapped[list["MedicationSchedule"]] = relationship(back_populates="medication", cascade="all, delete-orphan")
    intakes: Mapped[list["IntakeLog"]] = relationship(back_populates="medication", cascade="all, delete-orphan")


class MedicationSchedule(Base):
    __tablename__ = "medication_schedules"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=uuid4)
    medication_id: Mapped[str] = mapped_column(UUID, ForeignKey("medications.id", ondelete="CASCADE"))
    time_of_day: Mapped[time] = mapped_column(Time)
    medication: Mapped[Medication] = relationship(back_populates="schedules")


class IntakeLog(Base):
    __tablename__ = "intake_logs"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=uuid4)
    user_id: Mapped[str] = mapped_column(UUID, ForeignKey("profiles.id"), index=True)
    medication_id: Mapped[str] = mapped_column(UUID, ForeignKey("medications.id", ondelete="CASCADE"))
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    status: Mapped[str] = mapped_column(String, default="pending")
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    photo_url: Mapped[str | None] = mapped_column(String)
    alert_sent: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    medication: Mapped[Medication] = relationship(back_populates="intakes")


class Symptom(Base):
    __tablename__ = "symptoms"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=uuid4)
    user_id: Mapped[str] = mapped_column(UUID, ForeignKey("profiles.id"), index=True)
    medication_id: Mapped[str | None] = mapped_column(UUID, ForeignKey("medications.id", ondelete="SET NULL"))
    description: Mapped[str] = mapped_column(String)
    severity: Mapped[str | None] = mapped_column(String)
    ai_analysis: Mapped[str | None] = mapped_column(String)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ChatMessage(Base):
    __tablename__ = "ai_messages"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=uuid4)
    user_id: Mapped[str] = mapped_column(UUID, ForeignKey("profiles.id"), index=True)
    kind: Mapped[str] = mapped_column(String)
    role: Mapped[str] = mapped_column(String)
    content: Mapped[str] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class FamilyContact(Base):
    __tablename__ = "family_contacts"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=uuid4)
    user_id: Mapped[str] = mapped_column(UUID, ForeignKey("profiles.id"))
    chat_id: Mapped[str] = mapped_column(String)
    display_name: Mapped[str | None] = mapped_column(String)
    phone_number: Mapped[str | None] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ContactLinkToken(Base):
    __tablename__ = "contact_link_tokens"

    id: Mapped[str] = mapped_column(UUID, primary_key=True, default=uuid4)
    token: Mapped[str] = mapped_column(String, unique=True, index=True)
    user_id: Mapped[str] = mapped_column(UUID, ForeignKey("profiles.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used: Mapped[bool] = mapped_column(Boolean)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
