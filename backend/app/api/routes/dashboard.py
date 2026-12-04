# backend/app/api/routes/dashboard.py
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.dead_time_db import DeadTimeEventDB
from app.models.evaluation import Evaluation, FinalLevel
from app.models.meeting import Meeting, MeetingStatus
from app.models.user import User
from app.security.deps import require_user

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"],
                   dependencies=[Depends(require_user)])


class RubricDistribution(BaseModel):
    excelente: int
    bueno: int
    aceptable: int
    insuficiente: int
    deficiente: int


class OverviewOut(BaseModel):
    active_meetings: int
    finished_today: int
    dead_times_today: int
    total_silence_today_seconds: float
    evaluations_30d: int
    avg_score_pct: float
    rubric_distribution: RubricDistribution


class HourBucket(BaseModel):
    hour: int
    count: int
    total_seconds: float


class RankingRow(BaseModel):
    teacher_name: str
    evaluations: int
    avg_score_pct: float
    total_silence_seconds: float


@router.get("/overview", response_model=OverviewOut)
async def overview(db: AsyncSession = Depends(get_db)):
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    # Reuniones activas ahora
    active_result = await db.execute(
        select(func.count(Meeting.id)).where(
            Meeting.status == MeetingStatus.ACTIVE,
            Meeting.scheduled_end > now,
            Meeting.scheduled_start <= now,
        )
    )
    active_meetings = active_result.scalar() or 0

    # Finalizadas hoy
    finished_result = await db.execute(
        select(func.count(Meeting.id)).where(
            Meeting.status == MeetingStatus.FINISHED,
            Meeting.scheduled_end >= today_start,
        )
    )
    finished_today = finished_result.scalar() or 0

    # Silencios y segundos hoy
    dead_result = await db.execute(
        select(
            func.count(DeadTimeEventDB.id),
            func.coalesce(func.sum(DeadTimeEventDB.duration_seconds), 0.0),
        ).where(DeadTimeEventDB.start >= today_start)
    )
    dead_row = dead_result.first()
    dead_times_today = dead_row[0] if dead_row else 0
    total_silence_today = float(dead_row[1]) if dead_row else 0.0

    # Evaluaciones últimos 30 días
    thirty_days_ago = now - timedelta(days=30)
    ev_result = await db.execute(
        select(Evaluation).where(Evaluation.created_at >= thirty_days_ago)
    )
    evaluations = ev_result.scalars().all()
    evaluations_30d = len(evaluations)
    avg_score_pct = 0.0
    if evaluations:
        # El score está sobre 76 (max del template v1)
        avg_score_pct = (sum(e.final_score for e in evaluations) / (76.0 * evaluations_30d)) * 100

    # Distribución
    dist = {level: 0 for level in ["excelente", "bueno", "aceptable", "insuficiente", "deficiente"]}
    for e in evaluations:
        key = e.final_level.value if hasattr(e.final_level, "value") else str(e.final_level).lower()
        if key in dist:
            dist[key] += 1

    return OverviewOut(
        active_meetings=active_meetings,
        finished_today=finished_today,
        dead_times_today=dead_times_today,
        total_silence_today_seconds=total_silence_today,
        evaluations_30d=evaluations_30d,
        avg_score_pct=round(avg_score_pct, 1),
        rubric_distribution=RubricDistribution(**dist),
    )


@router.get("/timeseries", response_model=list[HourBucket])
async def timeseries(db: AsyncSession = Depends(get_db)):
    """Silencios agrupados por hora del día de hoy."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    result = await db.execute(
        select(
            func.extract("hour", DeadTimeEventDB.start).label("h"),
            func.count(DeadTimeEventDB.id).label("c"),
            func.coalesce(func.sum(DeadTimeEventDB.duration_seconds), 0.0).label("s"),
        )
        .where(DeadTimeEventDB.start >= today_start)
        .group_by("h")
        .order_by("h")
    )
    rows = {int(r.h): (r.c, float(r.s)) for r in result}

    # Rellenar las 24 horas (incluso las que no tienen eventos)
    return [
        HourBucket(hour=h, count=rows.get(h, (0, 0.0))[0], total_seconds=rows.get(h, (0, 0.0))[1])
        for h in range(24)
    ]


@router.get("/ranking", response_model=list[RankingRow])
async def ranking(db: AsyncSession = Depends(get_db)):
    """Top 5 docentes por score promedio (últimos 30 días)."""
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)

    # Score promedio por reunión
    ev_result = await db.execute(
        select(Evaluation).where(Evaluation.created_at >= thirty_days_ago)
    )
    evaluations = ev_result.scalars().all()

    if not evaluations:
        return []

    # Agrupar por meeting -> teacher
    meeting_ids = list({e.meeting_id for e in evaluations})
    meetings_result = await db.execute(
        select(Meeting).where(Meeting.id.in_(meeting_ids))
    )
    meetings = {m.id: m for m in meetings_result.scalars()}

    # Silencio total por reunión
    dead_result = await db.execute(
        select(
            DeadTimeEventDB.meeting_id,
            func.coalesce(func.sum(DeadTimeEventDB.duration_seconds), 0.0),
        )
        .where(DeadTimeEventDB.meeting_id.in_(meeting_ids))
        .group_by(DeadTimeEventDB.meeting_id)
    )
    silence_by_meeting = {r[0]: float(r[1]) for r in dead_result}

    # Agrupar por docente
    by_teacher: dict[str, dict] = {}
    for e in evaluations:
        m = meetings.get(e.meeting_id)
        if not m:
            continue
        key = m.teacher_name
        entry = by_teacher.setdefault(key, {"scores": [], "silence": 0.0})
        entry["scores"].append((e.final_score / 76.0) * 100)
        entry["silence"] += silence_by_meeting.get(m.id, 0.0)

    rows = [
        RankingRow(
            teacher_name=name,
            evaluations=len(v["scores"]),
            avg_score_pct=round(sum(v["scores"]) / len(v["scores"]), 1),
            total_silence_seconds=round(v["silence"], 1),
        )
        for name, v in by_teacher.items()
    ]
    rows.sort(key=lambda r: r.avg_score_pct, reverse=True)
    return rows[:5]
