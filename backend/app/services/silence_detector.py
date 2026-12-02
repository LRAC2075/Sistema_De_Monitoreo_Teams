# backend/app/services/silence_detector.py
from datetime import datetime

from app.models.transcript import DeadTimeEvent, TranscriptSegment


class SilenceDetector:
    def __init__(self, threshold_seconds: float = 30.0):
        self.threshold = threshold_seconds
        self._last_timestamp: dict[str, datetime] = {}

    def process(self, segment: TranscriptSegment) -> DeadTimeEvent | None:
        """Devuelve un evento de silencio si el delta supera el umbral."""
        meeting_id = segment.meeting_id
        previous = self._last_timestamp.get(meeting_id)

        event = None
        if previous is not None:
            delta = (segment.audio_capture_time - previous).total_seconds()
            if delta >= self.threshold:
                event = DeadTimeEvent(
                    meeting_id=meeting_id,
                    start=previous,
                    end=segment.audio_capture_time,
                    duration_seconds=delta,
                    threshold_seconds=self.threshold,
                )

        self._last_timestamp[meeting_id] = segment.audio_capture_time
        return event
