# backend/app/services/orchestrator.py
import asyncio
import json
import logging
import uuid
from typing import Awaitable, Callable, Optional

from redis.asyncio import Redis
from redis.asyncio.client import PubSub
from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.models.dead_time_db import DeadTimeEventDB
from app.models.meeting import Meeting
from app.models.transcript import TranscriptSegment
from app.models.transcript_db import TranscriptSegmentDB
from app.services.silence_detector import SilenceDetector

logger = logging.getLogger(__name__)


class Orchestrator:
    def __init__(self, redis: Redis, threshold_seconds: float = 10.0):
        self.redis = redis
        self.detector = SilenceDetector(threshold_seconds)
        self._task: Optional[asyncio.Task] = None
        self._pubsub: Optional[PubSub] = None
        # Cache: workiq_meeting_id (string) -> UUID interno
        self._meeting_cache: dict[str, uuid.UUID] = {}
        self.on_segment: Optional[Callable[[str], Awaitable[None]]] = None

    async def start(self) -> None:
        self._pubsub = self.redis.pubsub()
        await self._pubsub.psubscribe("transcript:*")
        self._task = asyncio.create_task(self._consume_loop(), name="orchestrator")
        logger.info("Orchestrator started (threshold=%.1fs)", self.detector.threshold)

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        if self._pubsub:
            await self._pubsub.punsubscribe()
            await self._pubsub.close()
        logger.info("Orchestrator stopped")

    def reset_meeting(self, meeting_id: str) -> None:
        """Limpia el estado del detector para una reunión (al iniciar sesión)."""
        self.detector.reset(meeting_id)
        logger.info("Detector reset for %s", meeting_id)

    async def _consume_loop(self) -> None:
        assert self._pubsub is not None, "Orchestrator not started"
        try:
            async for message in self._pubsub.listen():
                if message["type"] != "pmessage":
                    continue
                await self._handle_message(message)
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Orchestrator loop crashed")

    async def _resolve_meeting_uuid(self, external_id: str) -> Optional[uuid.UUID]:
        """Obtiene el UUID interno a partir del workiq_meeting_id, con cache."""
        if external_id in self._meeting_cache:
            return self._meeting_cache[external_id]

        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(Meeting.id).where(Meeting.workiq_meeting_id == external_id)
            )
            meeting_uuid = result.scalar_one_or_none()

        if meeting_uuid is not None:
            self._meeting_cache[external_id] = meeting_uuid
        return meeting_uuid

    async def _handle_message(self, message: dict) -> None:
        channel = message["channel"]
        external_id = channel.split(":", 1)[1] if ":" in channel else channel

        try:
            segment = TranscriptSegment.model_validate_json(message["data"])
        except Exception:
            logger.warning("Invalid transcript on %s", channel)
            return

        event = self.detector.process(segment)

        # 1. Publicar SIEMPRE primero (prioridad al tiempo real)
        if event is not None:
            await self.redis.publish(
                f"events:{external_id}",
                json.dumps({"type": "dead_time", "data": event.model_dump(mode="json")}),
            )
        await self.redis.publish(
            f"events:{external_id}",
            json.dumps({"type": "segment", "data": segment.model_dump(mode="json")}),
        )

        # 2. Persistir best-effort (no bloquea el stream si falla)
        try:
            await self._persist(external_id, segment, event)
        except Exception:
            logger.exception("Persistence failed for %s", external_id)

        # 3. Notificar al watchdog tras persistir el segmento
        if segment is not None and self.on_segment is not None:
            try:
                await self.on_segment(external_id)
            except Exception:
                logger.exception("on_segment callback failed")

    async def _persist(
        self,
        external_id: str,
        segment: TranscriptSegment,
        event,
    ) -> None:
        meeting_uuid = await self._resolve_meeting_uuid(external_id)
        if meeting_uuid is None:
            logger.warning(
                "Meeting '%s' not found in DB, segment not persisted", external_id
            )
            return

        async with AsyncSessionLocal() as session:
            session.add(
                TranscriptSegmentDB(
                    meeting_id=meeting_uuid,
                    external_segment_id=segment.segment_id,
                    speaker_id=segment.speaker_id,
                    speaker_name=segment.speaker_name,
                    text=segment.text,
                    language=segment.language,
                    audio_capture_time=segment.audio_capture_time,
                )
            )
            if event is not None:
                session.add(
                    DeadTimeEventDB(
                        meeting_id=meeting_uuid,
                        start=event.start,
                        end=event.end,
                        duration_seconds=event.duration_seconds,
                        threshold_seconds=event.threshold_seconds,
                    )
                )
            await session.commit()
