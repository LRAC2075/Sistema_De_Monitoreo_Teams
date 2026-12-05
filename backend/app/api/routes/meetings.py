# backend/app/api/routes/meetings.py
import csv
import io
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.dead_time_db import DeadTimeEventDB
from app.models.meeting import Meeting, MeetingStatus
from app.models.transcript_db import TranscriptSegmentDB
from app.models.user import User
from app.security.deps import require_admin, require_user

# El router exige autenticación para TODOS los endpoints.
# Los de escritura añaden require_admin a mayores.
router = APIRouter(
    prefix="/api/meetings",
    tags=["meetings"],
    dependencies=[Depends(require_user)],
)


# =====================================================================
# Schemas
# =====================================================================

class StatusUpdateIn(BaseModel):
    status: MeetingStatus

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


class MeetingHistoryOut(BaseModel):
    segments: list[SegmentOut]
    dead_times: list[DeadTimeOut]


class MeetingCreateIn(BaseModel):
    nrc: str
    teacher_name: str
    course_name: str | None = None
    scheduled_start: datetime
    scheduled_end: datetime
    workiq_meeting_id: str | None = None


class MeetingUpdateIn(BaseModel):
    nrc: str | None = None
    teacher_name: str | None = None
    course_name: str | None = None
    scheduled_start: datetime | None = None
    scheduled_end: datetime | None = None
    workiq_meeting_id: str | None = None
    status: MeetingStatus | None = None


class ImportRowError(BaseModel):
    row: int
    message: str


class ImportResult(BaseModel):
    created: int
    updated: int
    errors: list[ImportRowError]


# =====================================================================
# Rutas literales (deben ir ANTES de /{meeting_id})
# =====================================================================

@router.post("/{meeting_id}/status", response_model=MeetingOut)
async def transition_meeting_status(
    meeting_id: uuid.UUID,
    payload: StatusUpdateIn,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Transición manual de estado (solo admin, para excepciones)."""
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if meeting is None:
        raise HTTPException(status_code=404, detail="Meeting not found")

    # Validar transiciones permitidas
    allowed = {
        MeetingStatus.SCHEDULED: {MeetingStatus.ACTIVE, MeetingStatus.CANCELLED},
        MeetingStatus.ACTIVE: {MeetingStatus.FINISHED, MeetingStatus.CANCELLED},
        MeetingStatus.FINISHED: set(),
        MeetingStatus.CANCELLED: set(),
    }
    if payload.status not in allowed.get(meeting.status, set()):
        raise HTTPException(
            status_code=422,
            detail=f"Transición no permitida: {meeting.status.value} → {payload.status.value}",
        )

    meeting.status = payload.status
    await db.commit()
    await db.refresh(meeting)
    return meeting

@router.get("/summary", response_model=list[MeetingSummaryOut])
async def meetings_summary(
    db: AsyncSession = Depends(get_db),
    silence_threshold_seconds: float = 30.0,
):
    """Resumen agregado por reunión para el grid del dashboard."""
    meetings_result = await db.execute(select(Meeting).order_by(Meeting.nrc))
    meetings = meetings_result.scalars().all()
    if not meetings:
        return []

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

        is_within_window = now < m.scheduled_end
        seconds_since = None
        is_silent_now = False
        is_expired = m.status == MeetingStatus.ACTIVE and not is_within_window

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


@router.post("/import", response_model=ImportResult)
async def import_meetings_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Importa reuniones desde CSV. Columnas: nrc,teacher_name,course_name,scheduled_start,scheduled_end,workiq_meeting_id(opt)."""
    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(status_code=422, detail="El archivo debe ser .csv")

    content = await file.read()
    try:
        text = content.decode("utf-8-sig")  # tolera BOM de Excel
    except UnicodeDecodeError:
        raise HTTPException(status_code=422, detail="El archivo debe estar en UTF-8")

    reader = csv.DictReader(io.StringIO(text))
    required = {"nrc", "teacher_name", "scheduled_start", "scheduled_end"}
    if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
        raise HTTPException(
            status_code=422,
            detail=f"Faltan columnas requeridas: {sorted(required - set(reader.fieldnames or []))}",
        )

    created = 0
    updated = 0
    errors: list[ImportRowError] = []

    for idx, row in enumerate(reader, start=2):  # start=2: la fila 1 es el header
        try:
            nrc = (row.get("nrc") or "").strip()
            teacher = (row.get("teacher_name") or "").strip()
            start_raw = (row.get("scheduled_start") or "").strip()
            end_raw = (row.get("scheduled_end") or "").strip()

            if not nrc or not teacher or not start_raw or not end_raw:
                raise ValueError("nrc, teacher_name, scheduled_start y scheduled_end son obligatorios")

            try:
                start = datetime.fromisoformat(start_raw.replace("Z", "+00:00"))
                end = datetime.fromisoformat(end_raw.replace("Z", "+00:00"))
            except ValueError:
                raise ValueError("Fechas deben estar en formato ISO 8601 (YYYY-MM-DDTHH:MM:SS)")

            if end <= start:
                raise ValueError("scheduled_end debe ser posterior a scheduled_start")

            course = (row.get("course_name") or "").strip() or None
            workiq = (row.get("workiq_meeting_id") or "").strip() or None

            existing = await db.execute(
                select(Meeting).where(
                    Meeting.nrc == nrc,
                    Meeting.scheduled_start == start,
                )
            )
            meeting = existing.scalar_one_or_none()

            if meeting is None:
                db.add(
                    Meeting(
                        nrc=nrc,
                        teacher_name=teacher,
                        course_name=course,
                        scheduled_start=start,
                        scheduled_end=end,
                        workiq_meeting_id=workiq,
                        status=MeetingStatus.SCHEDULED,
                    )
                )
                created += 1
            else:
                meeting.teacher_name = teacher
                meeting.course_name = course
                meeting.scheduled_end = end
                if workiq:
                    meeting.workiq_meeting_id = workiq
                updated += 1

            # Commit por fila: si una falla, las anteriores ya están guardadas
            await db.commit()

        except Exception as e:
            await db.rollback()
            errors.append(ImportRowError(row=idx, message=str(e)))

    return ImportResult(created=created, updated=updated, errors=errors)


@router.get("/import/template")
async def download_template(_: User = Depends(require_admin)):
    """Devuelve una plantilla CSV de ejemplo."""
    csv_content = (
        "nrc,teacher_name,course_name,scheduled_start,scheduled_end,workiq_meeting_id\n"
        "NRC-001,Prof. Demo,Programación IOT,2026-12-10T08:00:00Z,2026-12-10T10:00:00Z,\n"
        "NRC-002,Profa. Ejemplo,Redes,2026-12-10T10:30:00Z,2026-12-10T12:30:00Z,\n"
    )
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="meetings_template.csv"'},
    )


# =====================================================================
# CRUD básico
# =====================================================================

@router.get("", response_model=list[MeetingOut])
async def list_meetings(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Meeting).order_by(Meeting.nrc))
    return result.scalars().all()


@router.post("", response_model=MeetingOut, status_code=201)
async def create_meeting(
    payload: MeetingCreateIn,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    if payload.scheduled_end <= payload.scheduled_start:
        raise HTTPException(status_code=422, detail="scheduled_end debe ser posterior a scheduled_start")

    meeting = Meeting(
        nrc=payload.nrc.strip(),
        teacher_name=payload.teacher_name.strip(),
        course_name=payload.course_name,
        scheduled_start=payload.scheduled_start,
        scheduled_end=payload.scheduled_end,
        workiq_meeting_id=payload.workiq_meeting_id,
        status=MeetingStatus.SCHEDULED,
    )
    db.add(meeting)
    await db.commit()
    await db.refresh(meeting)
    return meeting


# =====================================================================
# Rutas con {meeting_id} (deben ir DESPUÉS de las literales)
# =====================================================================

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


@router.get("/{meeting_id}/history", response_model=MeetingHistoryOut)
async def meeting_history(
    meeting_id: uuid.UUID,
    limit: int = 1000,
    db: AsyncSession = Depends(get_db),
):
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


@router.put("/{meeting_id}", response_model=MeetingOut)
async def update_meeting(
    meeting_id: uuid.UUID,
    payload: MeetingUpdateIn,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if meeting is None:
        raise HTTPException(status_code=404, detail="Meeting not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(meeting, field, value)

    if meeting.scheduled_end <= meeting.scheduled_start:
        raise HTTPException(status_code=422, detail="scheduled_end debe ser posterior a scheduled_start")

    await db.commit()
    await db.refresh(meeting)
    return meeting


@router.delete("/{meeting_id}", status_code=204)
async def delete_meeting(
    meeting_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    result = await db.execute(select(Meeting).where(Meeting.id == meeting_id))
    meeting = result.scalar_one_or_none()
    if meeting is None:
        raise HTTPException(status_code=404, detail="Meeting not found")
    await db.delete(meeting)  # cascade: borra segmentos, silencios y evaluación
    await db.commit()
    return None
