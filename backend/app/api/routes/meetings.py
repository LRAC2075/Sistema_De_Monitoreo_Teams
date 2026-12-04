# backend/app/api/routes/meetings.py
import uuid
from datetime import datetime, timezone

from app.security.deps import require_user
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.dead_time_db import DeadTimeEventDB
from app.models.meeting import Meeting, MeetingStatus
from app.models.transcript_db import TranscriptSegmentDB

router = APIRouter(
    prefix="/api/meetings",
    tags=["meetings"],
    dependencies=[Depends(require_user)],  # protege TODO el router
)


class MeetingOut(BaseModel):
    id: uuid.UUID
    workiq_meeting_id: str | None
    nrc: str
    teacher_name: str
    course_name: str | None
    status: MeetingStatus
    scheduled_start: datetime
    scheduled_end: datetime

    class Config:
        from_attributes = True


class SegmentOut(BaseModel):
    id: uuid.UUID
    external_segment_id: str | None
    speaker_name: str
    text: str
    audio_capture_time: datetime

    class Config:
        from_attributes = True


class DeadTimeOut(BaseModel):
    id: uuid.UUID
    start: datetime
    end: datetime
    duration_seconds: float
    threshold_seconds: float

    class Config:
        from_attributes = True


@router.get("", response_model=list[MeetingOut])
async def list_meetings(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Meeting).order_by(Meeting.nrc))
    return result.scalars().all()


@router.get("/{meeting_id}/segments", response_model=list[SegmentOut])
async def list_segments(
    meeting_id: uuid.UUID,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TranscriptSegmentDB)
        .where(TranscriptSegmentDB.meeting_id == meeting_id)
        .order_by(TranscriptSegmentDB.audio_capture_time.desc())
        .limit(limit)
    )
    return list(reversed(result.scalars().all()))


@router.get("/{meeting_id}/dead-times", response_model=list[DeadTimeOut])
async def list_dead_times(
    meeting_id: uuid.UUID,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(DeadTimeEventDB)
        .where(DeadTimeEventDB.meeting_id == meeting_id)
        .order_by(DeadTimeEventDB.start.desc())
        .limit(limit)
    )
    return result.scalars().all()

# app/api/routes/meetings.py (añadir después de los otros modelos)

class MeetingSummaryOut(BaseModel):
    id: uuid.UUID
    workiq_meeting_id: str | None
    nrc: str
    teacher_name: str
    course_name: str | None
    status: MeetingStatus
    scheduled_start: datetime
    scheduled_end: datetime
    segment_count: int
    dead_time_count: int
    total_silence_seconds: float
    last_segment_at: datetime | None
    last_speaker: str | None
    last_text: str | None
    seconds_since_last_segment: float | None
    is_silent_now: bool
    is_expired: bool


@router.get("/summary", response_model=list[MeetingSummaryOut])
async def meetings_summary(
    db: AsyncSession = Depends(get_db),
    silence_threshold_seconds: float = 30.0,
):
    """Resumen agregado por reunión para el grid del dashboard."""
    # 1. Reuniones
    meetings_result = await db.execute(select(Meeting).order_by(Meeting.nrc))
    meetings = meetings_result.scalars().all()

    if not meetings:
        return []

    # 2. Agregados de segmentos y silencios
    seg_agg_result = await db.execute(
        select(
            TranscriptSegmentDB.meeting_id,
            func.count(TranscriptSegmentDB.id).label("seg_count"),
        ).group_by(TranscriptSegmentDB.meeting_id)
    )
    seg_counts = {row.meeting_id: row.seg_count for row in seg_agg_result}

    dead_agg_result = await db.execute(
        select(
            DeadTimeEventDB.meeting_id,
            func.count(DeadTimeEventDB.id).label("dead_count"),
            func.coalesce(func.sum(DeadTimeEventDB.duration_seconds), 0.0).label("total_silence"),
        ).group_by(DeadTimeEventDB.meeting_id)
    )
    dead_stats = {
        row.meeting_id: (row.dead_count, float(row.total_silence))
        for row in dead_agg_result
    }

    # 3. Último segmento por reunión (PostgreSQL DISTINCT ON)
    last_seg_result = await db.execute(
        select(TranscriptSegmentDB)
        .distinct(TranscriptSegmentDB.meeting_id)
        .order_by(
            TranscriptSegmentDB.meeting_id,
            TranscriptSegmentDB.audio_capture_time.desc(),
        )
    )
    last_segments = {seg.meeting_id: seg for seg in last_seg_result.scalars()}

    now = datetime.now(timezone.utc)
    summaries: list[MeetingSummaryOut] = []
    for m in meetings:
        seg_count = seg_counts.get(m.id, 0)
        dead_count, total_silence = dead_stats.get(m.id, (0, 0.0))
        last_seg = last_segments.get(m.id)

        # ¿Estamos aún dentro de la ventana programada?
        is_within_window = now < m.scheduled_end

        seconds_since = None
        is_silent_now = False
        is_expired = False

        if m.status == MeetingStatus.ACTIVE and not is_within_window:
            is_expired = True

        if last_seg is not None:
            seconds_since = (now - last_seg.audio_capture_time).total_seconds()
            is_silent_now = (
                m.status == MeetingStatus.ACTIVE
                and is_within_window
                and seconds_since >= silence_threshold_seconds
            )

        summaries.append(
            MeetingSummaryOut(
                id=m.id,
                workiq_meeting_id=m.workiq_meeting_id,
                nrc=m.nrc,
                teacher_name=m.teacher_name,
                course_name=m.course_name,
                status=m.status,
                scheduled_start=m.scheduled_start,
                scheduled_end=m.scheduled_end,
                segment_count=seg_count,
                dead_time_count=dead_count,
                total_silence_seconds=total_silence,
                last_segment_at=last_seg.audio_capture_time if last_seg else None,
                last_speaker=last_seg.speaker_name if last_seg else None,
                last_text=last_seg.text if last_seg else None,
                seconds_since_last_segment=seconds_since,
                is_silent_now=is_silent_now,
                is_expired=is_expired,
            )
        )

    return summaries

class MeetingHistoryOut(BaseModel):
    segments: list[SegmentOut]
    dead_times: list[DeadTimeOut]


@router.get("/{meeting_id}/history", response_model=MeetingHistoryOut)
async def meeting_history(
    meeting_id: uuid.UUID,
    limit: int = 1000,
    db: AsyncSession = Depends(get_db),
):
    """Histórico completo (segmentos + silencios) en orden cronológico ascendente."""
    seg_result = await db.execute(
        select(TranscriptSegmentDB)
        .where(TranscriptSegmentDB.meeting_id == meeting_id)
        .order_by(TranscriptSegmentDB.audio_capture_time.asc())
        .limit(limit)
    )
    dead_result = await db.execute(
        select(DeadTimeEventDB)
        .where(DeadTimeEventDB.meeting_id == meeting_id)
        .order_by(DeadTimeEventDB.start.asc())
        .limit(limit)
    )
    return MeetingHistoryOut(
        segments=[SegmentOut.model_validate(s) for s in seg_result.scalars()],
        dead_times=[DeadTimeOut.model_validate(d) for d in dead_result.scalars()],
    )
