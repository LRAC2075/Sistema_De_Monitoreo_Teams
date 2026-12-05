# backend/app/models/evaluation.py
import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, String, Text, func
from sqlalchemy import Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class EvaluationLevel(str, enum.Enum):
    DESTACA = "destaca"
    SATISFACTORIO = "satisfactorio"
    EN_PROCESO = "en_proceso"
    NO_LOGRADO = "no_logrado"


class FinalLevel(str, enum.Enum):
    EXCELENTE = "excelente"
    BUENO = "bueno"
    ACEPTABLE = "aceptable"
    INSUFICIENTE = "insuficiente"
    DEFICIENTE = "deficiente"


class Evaluation(Base):
    __tablename__ = "evaluations"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    meeting_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("meetings.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,  # una evaluación por reunión
        index=True,
    )
    template_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("rubric_templates.id"),
        nullable=False,
    )
    evaluator_name: Mapped[str] = mapped_column(String(200), nullable=False)
    evaluator_id: Mapped[str | None] = mapped_column(String(50), nullable=True)

    positives: Mapped[str | None] = mapped_column(Text, nullable=True)
    improvements: Mapped[str | None] = mapped_column(Text, nullable=True)
    observations: Mapped[str | None] = mapped_column(Text, nullable=True)

    final_score: Mapped[float] = mapped_column(Float, nullable=False)
    final_level: Mapped[FinalLevel] = mapped_column(
        SAEnum(FinalLevel, name="final_level"), nullable=False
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

    scores: Mapped[list["EvaluationScore"]] = relationship(
        back_populates="evaluation",
        cascade="all, delete-orphan",
        lazy="selectin",
    )


class EvaluationScore(Base):
    __tablename__ = "evaluation_scores"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    evaluation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("evaluations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    criterion_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("rubric_criteria.id"),
        nullable=False,
    )
    level: Mapped[EvaluationLevel] = mapped_column(
        SAEnum(EvaluationLevel, name="evaluation_level"), nullable=False
    )
    points: Mapped[float] = mapped_column(Float, nullable=False)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)

    evaluation: Mapped["Evaluation"] = relationship(back_populates="scores")
