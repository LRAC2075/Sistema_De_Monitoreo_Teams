# backend/app/services/meeting_scheduler.py
import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy import update

from app.db.session import AsyncSessionLocal
from app.models.meeting import Meeting, MeetingStatus

logger = logging.getLogger(__name__)


async def transition_meetings() -> None:
    """Transiciona estados según la ventana horaria."""
    now = datetime.now(timezone.utc)
    async with AsyncSessionLocal() as session:
        # SCHEDULED → ACTIVE (cuando ya empezó pero no terminó)
        r1 = await session.execute(
            update(Meeting)
            .where(
                Meeting.status == MeetingStatus.SCHEDULED,
                Meeting.scheduled_start <= now,
                Meeting.scheduled_end > now,
            )
            .values(status=MeetingStatus.ACTIVE)
            .returning(Meeting.nrc)
        )
        started = [row[0] for row in r1]

        # ACTIVE → FINISHED (cuando ya pasó el fin)
        r2 = await session.execute(
            update(Meeting)
            .where(
                Meeting.status == MeetingStatus.ACTIVE,
                Meeting.scheduled_end <= now,
            )
            .values(status=MeetingStatus.FINISHED)
            .returning(Meeting.nrc)
        )
        finished = [row[0] for row in r2]

        await session.commit()

        if started:
            logger.info("Meetings → ACTIVE: %s", started)
        if finished:
            logger.info("Meetings → FINISHED: %s", finished)


async def scheduler_loop(interval_seconds: int = 60) -> None:
    """Ejecuta transition_meetings cada N segundos."""
    try:
        # Primera pasada al arrancar, para no esperar 60s
        try:
            await transition_meetings()
        except Exception:
            logger.exception("Initial scheduler pass failed")
        while True:
            await asyncio.sleep(interval_seconds)
            try:
                await transition_meetings()
            except Exception:
                logger.exception("Scheduler iteration failed")
    except asyncio.CancelledError:
        logger.info("Scheduler stopped")
        raise
