# backend/app/models/meeting.py
import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy import Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class MeetingStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    ACTIVE = "active"
    FINISHED = "finished"
    CANCELLED = "cancelled"


class Meeting(Base):
    """Una sesión de clase monitoreada (NRC + docente + horario)."""

    __tablename__ = "meetings"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    nrc: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    teacher_name: Mapped[str] = mapped_column(String(200), nullable=False)
    course_name: Mapped[str | None] = mapped_column(String(200), nullable=True)

    scheduled_start: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    scheduled_end: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )

    status: Mapped[MeetingStatus] = mapped_column(
        SAEnum(MeetingStatus, name="meeting_status"),
        default=MeetingStatus.SCHEDULED,
        nullable=False,
        index=True,
    )

    # ID externo de Work IQ (meetingId + passcode) cuando llegue la integración
    workiq_meeting_id: Mapped[str | None] = mapped_column(
        String(255), nullable=True, unique=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relaciones (lazy="selectin" para cargar en una sola query en async)
    transcript_segments: Mapped[list["TranscriptSegmentDB"]] = relationship(
        back_populates="meeting",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    dead_time_events: Mapped[list["DeadTimeEventDB"]] = relationship(
        back_populates="meeting",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<Meeting nrc={self.nrc} status={self.status.value}>"


# Imports al final para evitar ciclos
from app.models.dead_time_db import DeadTimeEventDB  # noqa: E402
from app.models.transcript_db import TranscriptSegmentDB  # noqa: E402
