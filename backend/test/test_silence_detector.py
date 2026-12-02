# backend/tests/test_silence_detector.py
from datetime import UTC, datetime, timedelta

from app.models.transcript import TranscriptSegment
from app.services.silence_detector import SilenceDetector


def make_segment(meeting_id: str, at: datetime) -> TranscriptSegment:
    return TranscriptSegment(
        meeting_id=meeting_id,
        segment_id="seg-1",
        speaker_id="teacher-001",
        speaker_name="Prof. Demo",
        text="Hola",
        audio_capture_time=at,
        received_at=at,
        language="es-PE",
    )


def test_first_segment_returns_no_event():
    detector = SilenceDetector(threshold_seconds=30)
    t0 = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)
    assert detector.process(make_segment("m1", t0)) is None


def test_short_gap_does_not_trigger():
    detector = SilenceDetector(threshold_seconds=30)
    t0 = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)
    detector.process(make_segment("m1", t0))
    event = detector.process(make_segment("m1", t0 + timedelta(seconds=10)))
    assert event is None


def test_long_gap_triggers_event():
    detector = SilenceDetector(threshold_seconds=30)
    t0 = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)
    detector.process(make_segment("m1", t0))
    t1 = t0 + timedelta(seconds=75)
    event = detector.process(make_segment("m1", t1))

    assert event is not None
    assert event.meeting_id == "m1"
    assert event.duration_seconds == 75.0
    assert event.start == t0
    assert event.end == t1
    assert event.threshold_seconds == 30


def test_gap_equal_to_threshold_triggers():
    """El umbral es inclusivo: 30s exactos sí dispara."""
    detector = SilenceDetector(threshold_seconds=30)
    t0 = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)
    detector.process(make_segment("m1", t0))
    event = detector.process(make_segment("m1", t0 + timedelta(seconds=30)))
    assert event is not None


def test_multiple_meetings_are_isolated():
    """Un silencio en una reunión no debe afectar a otra."""
    detector = SilenceDetector(threshold_seconds=30)
    t0 = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)

    detector.process(make_segment("m1", t0))
    detector.process(make_segment("m2", t0 + timedelta(seconds=5)))

    # Reunión m1 tiene un gap largo
    event_m1 = detector.process(make_segment("m1", t0 + timedelta(seconds=60)))
    # Reunión m2 llega justo después (sin gap)
    event_m2 = detector.process(make_segment("m2", t0 + timedelta(seconds=10)))

    assert event_m1 is not None
    assert event_m1.meeting_id == "m1"
    assert event_m2 is None


def test_reset_clears_state():
    detector = SilenceDetector(threshold_seconds=30)
    t0 = datetime(2026, 12, 1, 10, 0, 0, tzinfo=UTC)
    detector.process(make_segment("m1", t0))
    detector.reset("m1")

    # Tras reset, el siguiente segmento es "el primero" y no dispara evento
    assert detector.process(make_segment("m1", t0 + timedelta(seconds=120))) is None
