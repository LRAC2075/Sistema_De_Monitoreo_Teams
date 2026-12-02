# backend/app/models/transcript_db.py
import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class TranscriptSegmentDB(Base):
    """Persistencia de un segmento de transcripción recibido de Work IQ."""

    __tablename__ = "transcript_segments"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    meeting_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("meetings.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # ID del segmento tal como lo emite Work IQ (para idempotencia)
    external_segment_id: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )

    speaker_id: Mapped[str] = mapped_column(String(100), nullable=False)
    speaker_name: Mapped[str] = mapped_column(String(200), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str] = mapped_column(String(20), default="es-PE", nullable=False)

    audio_capture_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, index=True
    )
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    meeting: Mapped["Meeting"] = relationship(
        back_populates="transcript_segments", lazy="joined"
    )

    def __repr__(self) -> str:
        return f"<TranscriptSegmentDB speaker={self.speaker_name} at={self.audio_capture_time}>"


from app.models.meeting import Meeting  # noqa: E402
