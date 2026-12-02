import asyncio

from fastapi import APIRouter, HTTPException, Request

from app.config import settings
from app.services.mock_generator import generate_meeting_stream

router = APIRouter(prefix="/api/dev", tags=["dev"])

@router.post("/start-mock/{meeting_id}")
async def start_mock(
    meeting_id: str,
    request: Request,
    nrc: str = "TEST-001",
    total_segments: int = 12,
    fast: bool = True,
):
    if not settings.DEV_MODE:
        raise HTTPException(status_code=403, detail="Only available in DEV_MODE")

    # Limpia el estado del detector para que el primer segmento
    # no se compare con el de una sesión anterior.
    request.app.state.orchestrator.reset_meeting(meeting_id)

    redis = request.app.state.redis
    asyncio.create_task(
        generate_meeting_stream(
            redis,
            meeting_id=meeting_id,
            nrc=nrc,
            total_segments=total_segments,
            fast=fast,
        ),
        name=f"mock-{meeting_id}",
    )
    return {"status": "started", "meeting_id": meeting_id, "nrc": nrc}
