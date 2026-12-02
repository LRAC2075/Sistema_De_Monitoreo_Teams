# app/services/orchestrator.py
import asyncio
import json
import logging
from typing import Optional

from redis.asyncio import Redis
from redis.asyncio.client import PubSub

from app.models.transcript import TranscriptSegment
from app.services.silence_detector import SilenceDetector

logger = logging.getLogger(__name__)


class Orchestrator:
    """Procesa segmentos crudos y publica eventos enriquecidos a los clientes."""

    def __init__(self, redis: Redis, threshold_seconds: float = 10.0):
        self.redis = redis
        self.detector = SilenceDetector(threshold_seconds)
        self._task: asyncio.Task | None = None
        self._pubsub = None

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

    async def _handle_message(self, message: dict) -> None:
        channel = message["channel"]
        meeting_id = channel.split(":", 1)[1] if ":" in channel else channel
        try:
            segment = TranscriptSegment.model_validate_json(message["data"])
        except Exception:
            logger.warning("Invalid transcript on %s", channel)
            return

        # Silencio se emite ANTES del segmento (orden cronológico)
        event = self.detector.process(segment)
        if event is not None:
            await self.redis.publish(
                f"events:{meeting_id}",
                json.dumps({"type": "dead_time", "data": event.model_dump(mode="json")}),
            )

        await self.redis.publish(
            f"events:{meeting_id}",
            json.dumps({"type": "segment", "data": segment.model_dump(mode="json")}),
        )

    async def reset_meeting(self, meeting_id: str) -> None:
        """Limpia el estado del detector para una reunión (al iniciar sesión)."""
        self.detector.reset(meeting_id)
        logger.info("Detector reset for %s", meeting_id)
