import uuid
from datetime import date, datetime, time

from pydantic import BaseModel, Field


class ProfileIn(BaseModel):
    full_name: str | None = None
    expo_push_token: str | None = None
    reminders_enabled: bool | None = None
    vibration_enabled: bool | None = None
    alert_family_minutes: int | None = None


class ProfileOut(BaseModel):
    id: uuid.UUID
    full_name: str | None = None
    expo_push_token: str | None = None
    reminders_enabled: bool = True
    vibration_enabled: bool = True
    alert_family_minutes: int = 10

    model_config = {"from_attributes": True}


class MedicationScheduleIn(BaseModel):
    time_of_day: time


class MedicationScheduleOut(BaseModel):
    id: uuid.UUID
    medication_id: uuid.UUID
    time_of_day: time

    model_config = {"from_attributes": True}


class MedicationIn(BaseModel):
    name: str
    dose: str
    frequency_hours: int | None = None
    start_date: date
    duration_days: int
    notes: str | None = None
    schedules: list[MedicationScheduleIn] = []


class MedicationOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    dose: str
    frequency_hours: int | None = None
    start_date: date
    duration_days: int
    end_date: date
    notes: str | None = None
    source: str
    active: bool
    created_at: datetime
    schedules: list[MedicationScheduleOut] = []
    taken_count: int = 0
    missed_count: int = 0

    model_config = {"from_attributes": True}


class IntakeOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    medication_id: uuid.UUID
    scheduled_at: datetime
    status: str
    confirmed_at: datetime | None = None
    photo_url: str | None = None
    alert_sent: bool = False
    medication_name: str | None = None

    model_config = {"from_attributes": True}


class SymptomIn(BaseModel):
    description: str
    severity: str | None = None
    medication_id: str | None = None
    occurred_at: datetime | None = None


class SymptomOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    medication_id: uuid.UUID | None = None
    description: str
    severity: str | None = None
    ai_analysis: str | None = None
    occurred_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}


class CalendarDay(BaseModel):
    day: date
    taken: int
    missed: int
    pending: int
    symptoms: int
    adherence: int


class ChatIn(BaseModel):
    message: str


class ChatOut(BaseModel):
    answer: str


class PrescriptionMedication(BaseModel):
    name: str
    dose: str
    frequency_hours: int | None = None
    notes: str | None = None


class PrescriptionOCR(BaseModel):
    medications: list[PrescriptionMedication]
    raw_text: str


class FamilyContactIn(BaseModel):
    display_name: str | None = None
    phone_number: str | None = None


class FamilyContactUpdate(BaseModel):
    display_name: str | None = None
    phone_number: str | None = None


class FamilyContactOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    chat_id: str
    display_name: str | None = None
    phone_number: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
