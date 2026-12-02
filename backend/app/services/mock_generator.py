# backend/app/services/mock_generator.py
import asyncio
import json
import random
from datetime import UTC, datetime
from uuid import uuid4

from redis.asyncio import Redis

MOCK_SPEECHES = [
    "Buenos días, vamos a comenzar la clase de hoy.",
    "Recuerden que el examen parcial es la próxima semana.",
    "¿Alguien tiene alguna duda sobre el tema anterior?",
    "Vamos a revisar el ejercicio número tres.",
    "Excelente participación, continuemos con el siguiente punto.",
    "Por favor, abran el material en la página veinte.",
]

async def generate_meeting_stream(
    redis: Redis,
    meeting_id: str,
    nrc: str,
    total_segments: int = 20,
):
    """Simula el stream SSE de Work IQ para una reunión."""
    for i in range(total_segments):
        # Pausa realista entre segmentos (2-8 s)
        await asyncio.sleep(random.uniform(2, 8))
        segment = {
            "meeting_id": meeting_id,
            "segment_id": str(uuid4()),
            "speaker_id": "teacher-001",
            "speaker_name": "Prof. Demo",
            "text": random.choice(MOCK_SPEECHES),
            "audio_capture_time": datetime.now(UTC).isoformat(),
            "received_at": datetime.now(UTC).isoformat(),
            "language": "es-PE",
        }
        await redis.publish(
            f"transcript:{meeting_id}",
            json.dumps(segment),
        )
        # Cada 5 segmentos, simula un silencio largo (60-90 s)
        if i > 0 and i % 5 == 0:
            await asyncio.sleep(60)
