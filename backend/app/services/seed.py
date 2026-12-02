# backend/app/services/seed.py
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.models.meeting import Meeting, MeetingStatus

logger = logging.getLogger(__name__)


async def seed_dev_meetings() -> None:
    """Crea reuniones de prueba si no existen. Idempotente."""
    seeds = [
        {
            "workiq_meeting_id": "test-1",
            "nrc": "TEST-001",
            "teacher_name": "Prof. Demo",
            "course_name": "Curso de Prueba A",
        },
        {
            "workiq_meeting_id": "test-2",
            "nrc": "TEST-002",
            "teacher_name": "Profa. Ejemplo",
            "course_name": "Curso de Prueba B",
        },
    ]

    async with AsyncSessionLocal() as session:
        for seed in seeds:
            result = await session.execute(
                select(Meeting).where(
                    Meeting.workiq_meeting_id == seed["workiq_meeting_id"]
                )
            )
            if result.scalar_one_or_none() is not None:
                continue

            now = datetime.now(timezone.utc)
            meeting = Meeting(
                workiq_meeting_id=seed["workiq_meeting_id"],
                nrc=seed["nrc"],
                teacher_name=seed["teacher_name"],
                course_name=seed["course_name"],
                scheduled_start=now,
                scheduled_end=now + timedelta(hours=1),
                status=MeetingStatus.ACTIVE,
            )
            session.add(meeting)
            logger.info("Seeded meeting %s (nrc=%s)", seed["workiq_meeting_id"], seed["nrc"])

        await session.commit()
