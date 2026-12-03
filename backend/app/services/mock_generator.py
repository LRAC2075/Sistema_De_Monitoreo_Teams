# app/services/mock_generator.py
import asyncio
import json
import logging
import random
from datetime import UTC, datetime
from uuid import uuid4

from redis.asyncio import Redis

logger = logging.getLogger(__name__)

MOCK_SPEECHES = [
    "Buenos días, vamos a comenzar la clase de hoy.",
    "Recuerden que el examen parcial es la próxima semana.",
    "¿Alguien tiene alguna duda sobre el tema anterior?",
    "Vamos a revisar el ejercicio número tres.",
    "Excelente participación, continuemos con el siguiente punto.",
    "Por favor, abran el material en la página veinte.",
    "Hagamos una pausa breve para revisar sus apuntes.",
    "Como pueden ver en la diapositiva, la fórmula es la siguiente.",
    "¿Podrían compartir sus respuestas con el resto de la clase?",
    "Muy bien, ahora pasemos al siguiente concepto.",
]


async def generate_meeting_stream(
    redis: Redis,
    meeting_id: str,
    nrc: str,
    teacher_name: str = "Prof. Demo",  # ← parámetro nuevo
    total_segments: int = 12,
    fast: bool = True,
) -> None:
    """Simula el stream SSE de Work IQ para una reunión."""
    logger.info("Mock stream START for %s (nrc=%s, teacher=%s)", meeting_id, nrc, teacher_name)
    try:
        for i in range(total_segments):
            pause = random.uniform(1, 2) if fast else random.uniform(3, 8)
            await asyncio.sleep(pause)

            now = datetime.now(UTC).isoformat()
            segment = {
                "meeting_id": meeting_id,
                "segment_id": str(uuid4()),
                "speaker_id": f"teacher-{nrc}",
                "speaker_name": teacher_name,  # ← usar el nombre correcto
                "text": random.choice(MOCK_SPEECHES),
                "audio_capture_time": now,
                "received_at": now,
                "language": "es-PE",
            }
            await redis.publish(f"transcript:{meeting_id}", json.dumps(segment))

            # Silencio periódico que supera el umbral (10s en dev)
            if (i + 1) % 4 == 0 and i < total_segments - 1:
                silence = 15 if fast else 60
                logger.info("Simulating %ss silence in %s", silence, meeting_id)
                await asyncio.sleep(silence)

        logger.info("Mock stream DONE for %s", meeting_id)
    except asyncio.CancelledError:
        logger.info("Mock stream CANCELLED for %s", meeting_id)
        raise
