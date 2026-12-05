# backend/app/api/routes/alerts.py
import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.alert import Alert
from app.models.user import User, UserRole
from app.security.deps import require_role, require_user
from app.security.jwt import decode_token

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


class AlertOut(BaseModel):
    id: uuid.UUID
    meeting_id: uuid.UUID
    nrc: str
    teacher_name: str
    silence_started_at: datetime
    duration_seconds: float
    threshold_seconds: float
    acknowledged: bool
    acknowledged_by: str | None
    acknowledged_at: datetime | None
    created_at: datetime

    class Config:
        from_attributes = True

    @classmethod
    def from_orm_alert(cls, a: Alert) -> "AlertOut":
        return cls(
            id=a.id,
            meeting_id=a.meeting_id,
            nrc=a.nrc_snapshot,
            teacher_name=a.teacher_name_snapshot,
            silence_started_at=a.silence_started_at,
            duration_seconds=a.duration_seconds,
            threshold_seconds=a.threshold_seconds,
            acknowledged=a.acknowledged,
            acknowledged_by=a.acknowledged_by,
            acknowledged_at=a.acknowledged_at,
            created_at=a.created_at,
        )


class AckIn(BaseModel):
    pass  # sin body, se identifica por el user autenticado


# REST
@router.get("/today", response_model=list[AlertOut])
async def list_today_alerts(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_user),
):
    """Todas las alertas del día (ack y no ack)."""
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    result = await db.execute(
        select(Alert)
        .where(Alert.created_at >= today_start)
        .order_by(Alert.created_at.desc())
    )
    return [AlertOut.from_orm_alert(a) for a in result.scalars()]


@router.post("/{alert_id}/ack", response_model=AlertOut)
async def acknowledge_alert(
    alert_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_user),
):
    result = await db.execute(select(Alert).where(Alert.id == alert_id))
    alert = result.scalar_one_or_none()
    if alert is None:
        raise HTTPException(status_code=404, detail="Alert not found")
    if not alert.acknowledged:
        alert.acknowledged = True
        alert.acknowledged_by = user.full_name
        alert.acknowledged_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(alert)
    return AlertOut.from_orm_alert(alert)


# WebSocket
require_monitor = require_role(UserRole.ADMIN, UserRole.MONITOR)


@router.websocket("/ws")
async def alerts_stream(websocket: WebSocket):
    await websocket.accept()
    try:
        auth_msg = await websocket.receive_json()
    except WebSocketDisconnect:
        logger.info("Alert WS closed before auth (likely HMR)")
        return
    if auth_msg.get("type") != "authenticate":
        await websocket.close(code=4001, reason="Expected authenticate message")
        return
    payload = decode_token(auth_msg.get("token") or "")
    if payload is None:
        await websocket.close(code=4001, reason="Invalid token")
        return
    role = payload.get("role")
    if role not in (UserRole.ADMIN.value, UserRole.MONITOR.value):
        await websocket.close(code=4403, reason="Insufficient permissions")
        return

    redis = websocket.app.state.redis
    pubsub = redis.pubsub()
    await pubsub.subscribe("alerts:all")
    try:
        async for message in pubsub.listen():
            if message["type"] == "message":
                await websocket.send_text(message["data"])
    except WebSocketDisconnect:
        pass
    finally:
        await pubsub.unsubscribe("alerts:all")
        await pubsub.close()
