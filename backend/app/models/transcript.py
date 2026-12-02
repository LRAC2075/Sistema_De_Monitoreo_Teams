# backend/app/models/transcript.py
from datetime import datetime

from pydantic import BaseModel


class TranscriptSegment(BaseModel):
    """Un segmento de transcripción, tal como lo emite Work IQ."""
    meeting_id: str
    segment_id: str
    speaker_id: str
    speaker_name: str
    text: str
    audio_capture_time: datetime  # momento en que se habló
    received_at: datetime         # momento en que llegó al backend
    language: str = "es-PE"

class DeadTimeEvent(BaseModel):
    """Un periodo de silencio detectado."""
    meeting_id: str
    start: datetime
    end: datetime
    duration_seconds: float
    threshold_seconds: float

class MeetingState(BaseModel):
    """Estado agregado de una reunión activa."""
    meeting_id: str
    nrc: str | None = None
    teacher_name: str | None = None
    is_active: bool = True
    last_segment_at: datetime | None = None
    total_silence_seconds: float = 0.0
    segment_count: int = 0
