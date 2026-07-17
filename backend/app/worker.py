import asyncio
from datetime import datetime, timedelta, timezone

from apscheduler.schedulers.blocking import BlockingScheduler
from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models import FamilyContact, IntakeLog, Medication, UserProfile
from app.services.notifications import send_expo_push, send_telegram


async def process_due_intakes() -> None:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    grace_limit = now - timedelta(minutes=settings.missed_grace_minutes)

    with SessionLocal() as db:
        due = db.scalars(
            select(IntakeLog).where(
                IntakeLog.status == "pending",
                IntakeLog.scheduled_at <= now,
                IntakeLog.alert_sent == False,
            )
        ).all()

        for intake in due:
            profile = db.get(UserProfile, intake.user_id)
            medication = db.get(Medication, intake.medication_id)
            if profile and profile.expo_push_token:
                await send_expo_push(
                    profile.expo_push_token,
                    "Hora de tu medicamento",
                    f"Confirma la toma de {medication.name if medication else 'tu medicamento'} con una foto.",
                    {"intake_id": intake.id},
                )
            intake.alert_sent = True

            if intake.scheduled_at <= grace_limit:
                intake.status = "missed"
                contacts = db.scalars(
                    select(FamilyContact).where(FamilyContact.user_id == intake.user_id)
                ).all()
                for contact in contacts:
                    await send_telegram(
                        contact.chat_id,
                        f"Alerta PuntualMed: no se confirmo la toma programada de {medication.name if medication else 'un medicamento'}.",
                    )

        db.commit()


def job() -> None:
    asyncio.run(process_due_intakes())


if __name__ == "__main__":
    scheduler = BlockingScheduler(timezone="UTC")
    scheduler.add_job(job, "interval", minutes=1, id="puntualmed-reminders", max_instances=1)
    job()
    scheduler.start()
