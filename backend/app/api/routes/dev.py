# app/api/routes/dev.py
import asyncio
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select

from app.config import settings
from app.db.session import AsyncSessionLocal
from app.models.meeting import Meeting
from app.models.user import User
from app.security.deps import require_user
from app.services.mock_generator import generate_meeting_stream

router = APIRouter(prefix="/api/dev", tags=["dev"])


@router.post("/start-mock/{meeting_id}")
async def start_mock(
    meeting_id: str,
    request: Request,
    nrc: str = "TEST-001",
    total_segments: int = 12,
    fast: bool = True,
    _: User = Depends(require_user),  # solo usuarios autenticados
):
    if not settings.DEV_MODE:
        raise HTTPException(status_code=403, detail="Only available in DEV_MODE")

    # Buscar el teacher_name real de la BD
    teacher_name = "Prof. Demo"
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(Meeting.teacher_name).where(Meeting.workiq_meeting_id == meeting_id)
        )
        found = result.scalar_one_or_none()
        if found:
            teacher_name = found

    request.app.state.orchestrator.reset_meeting(meeting_id)

    redis = request.app.state.redis
    asyncio.create_task(
        generate_meeting_stream(
            redis,
            meeting_id=meeting_id,
            nrc=nrc,
            teacher_name=teacher_name,
            total_segments=total_segments,
            fast=fast,
        ),
        name=f"mock-{meeting_id}",
    )
    return {"status": "started", "meeting_id": meeting_id, "nrc": nrc, "teacher_name": teacher_name}
