# backend/app/services/alert_watchdog.py
import asyncio
import json
import logging
import uuid
from datetime import datetime, timezone

from redis.asyncio import Redis
from sqlalchemy import select

from app.config import settings
from app.db.session import AsyncSessionLocal
from app.models.alert import Alert
from app.models.meeting import Meeting, MeetingStatus
from app.models.transcript_db import TranscriptSegmentDB

logger = logging.getLogger(__name__)


class AlertWatchdog:
    """Revisa periódicamente reuniones activas y genera alertas por silencio crítico."""

    def __init__(self, redis: Redis):
        self.redis = redis
        # Cache: meeting_id -> datetime de la última alerta emitida
        self._last_alert: dict[uuid.UUID, datetime] = {}
        self._task: asyncio.Task | None = None

    async def start(self) -> None:
        self._task = asyncio.create_task(self._loop(), name="alert-watchdog")
        logger.info(
            "Alert watchdog started (threshold=%.0fs, interval=%ds)",
            settings.ALERT_THRESHOLD_SECONDS,
            settings.ALERT_WATCHDOG_INTERVAL,
        )

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        logger.info("Alert watchdog stopped")

    def reset_meeting(self, meeting_id: uuid.UUID) -> None:
        """Llamar cuando llega un nuevo segmento: la reunión 'revivió'."""
        self._last_alert.pop(meeting_id, None)

    async def _loop(self) -> None:
        try:
            while True:
                await asyncio.sleep(settings.ALERT_WATCHDOG_INTERVAL)
                try:
                    await self._check_active_meetings()
                except Exception:
                    logger.exception("Alert watchdog iteration failed")
        except asyncio.CancelledError:
            raise

    async def _check_active_meetings(self) -> None:
        now = datetime.now(timezone.utc)
        async with AsyncSessionLocal() as session:
            # Reuniones activas dentro de su ventana
            result = await session.execute(
                select(Meeting).where(
                    Meeting.status == MeetingStatus.ACTIVE,
                    Meeting.scheduled_end > now,
                )
            )
            meetings = result.scalars().all()

            for m in meetings:
                # Último segmento
                last_result = await session.execute(
                    select(TranscriptSegmentDB.audio_capture_time)
                    .where(TranscriptSegmentDB.meeting_id == m.id)
                    .order_by(TranscriptSegmentDB.audio_capture_time.desc())
                    .limit(1)
                )
                last_at = last_result.scalar_one_or_none()
                if last_at is None:
                    # Sin segmentos todavía: no alertamos (podría no haber empezado)
                    continue

                silence_seconds = (now - last_at).total_seconds()
                if silence_seconds < settings.ALERT_THRESHOLD_SECONDS:
                    continue

                # ¿Ya alertamos recientemente sin que llegue segmento nuevo?
                last_alert_at = self._last_alert.get(m.id)
                if last_alert_at is not None and last_at <= last_alert_at:
                    # El último segmento es anterior a la última alerta:
                    # ya alertamos por este silencio y no hay novedad
                    continue

                # Crear alerta
                alert = Alert(
                    meeting_id=m.id,
                    nrc_snapshot=m.nrc,
                    teacher_name_snapshot=m.teacher_name,
                    silence_started_at=last_at,
                    duration_seconds=silence_seconds,
                    threshold_seconds=settings.ALERT_THRESHOLD_SECONDS,
                )
                session.add(alert)
                await session.commit()
                await session.refresh(alert)

                self._last_alert[m.id] = now
                logger.warning(
                    "ALERT: %s (%s) sin transcripción por %.0fs",
                    m.nrc, m.teacher_name, silence_seconds,
                )

                # Publicar por Redis para el WS
                payload = {
                    "type": "alert",
                    "data": {
                        "id": str(alert.id),
                        "meeting_id": str(m.id),
                        "nrc": m.nrc,
                        "teacher_name": m.teacher_name,
                        "silence_started_at": last_at.isoformat(),
                        "duration_seconds": silence_seconds,
                        "threshold_seconds": settings.ALERT_THRESHOLD_SECONDS,
                        "created_at": alert.created_at.isoformat(),
                    },
                }
                await self.redis.publish("alerts:all", json.dumps(payload))
