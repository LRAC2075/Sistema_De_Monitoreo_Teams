# backend/app/api/routes/meetings.py
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.dead_time_db import DeadTimeEventDB
from app.models.meeting import Meeting, MeetingStatus
from app.models.transcript_db import TranscriptSegmentDB

router = APIRouter(prefix="/api/meetings", tags=["meetings"])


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
