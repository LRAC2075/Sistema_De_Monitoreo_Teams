# app/api/routes/ws.py
import asyncio
import json
import logging
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from redis.asyncio import Redis

from app.security.jwt import decode_token

logger = logging.getLogger(__name__)
router = APIRouter()

AUTH_TIMEOUT_SECONDS = 10.0


async def _authenticate_ws(websocket: WebSocket) -> dict[str, Any] | None:
    """Acepta el WebSocket y valida el primer mensaje de autenticación."""
    await websocket.accept()
    try:
        auth_msg = await asyncio.wait_for(
            websocket.receive_json(),
            timeout=AUTH_TIMEOUT_SECONDS,
        )
    except asyncio.TimeoutError:
        await websocket.close(code=4001, reason="Authentication timeout")
        return None
    except WebSocketDisconnect:
        logger.info("WS closed before auth (likely HMR)")
        return None
    except Exception:
        await websocket.close(code=4001, reason="Invalid authentication payload")
        return None

    if not isinstance(auth_msg, dict) or auth_msg.get("type") != "authenticate":
        await websocket.close(code=4001, reason="Expected authenticate message")
        return None

    token = auth_msg.get("token")
    payload = decode_token(token) if isinstance(token, str) and token else None
    if payload is None:
        await websocket.close(code=4001, reason="Invalid token")
        return None

    return payload


@router.websocket("/ws/events/all")
async def all_events_stream(websocket: WebSocket):
    """Stream multiplexado: recibe eventos de TODAS las reuniones activas."""
    payload = await _authenticate_ws(websocket)
    if payload is None:
        return

    redis: Redis = websocket.app.state.redis
    pubsub = redis.pubsub()
    await pubsub.psubscribe("events:*")
    logger.info("Multiplexed WS client authenticated: %s", payload.get("email"))
    try:
        async for message in pubsub.listen():
            if message["type"] != "pmessage":
                continue
            channel = message["channel"]
            external_id = channel.split(":", 1)[1] if ":" in channel else channel
            try:
                event_data = json.loads(message["data"])
            except Exception:
                continue
            # Envolvemos con el meeting_id del canal para que el frontend
            # sepa a qué reunión pertenece cada evento.
            event_data["meeting_id"] = external_id
            await websocket.send_json(event_data)
    except WebSocketDisconnect:
        logger.info("Multiplexed WS client disconnected")
    except Exception:
        logger.exception("Multiplexed WS error")
    finally:
        try:
            await pubsub.punsubscribe("events:*")
            await pubsub.close()
        except Exception:
            pass


@router.websocket("/ws/meetings/{meeting_id}")
async def meeting_stream(websocket: WebSocket, meeting_id: str):
    payload = await _authenticate_ws(websocket)
    if payload is None:
        return

    redis: Redis = websocket.app.state.redis
    pubsub = redis.pubsub()
    await pubsub.subscribe(f"events:{meeting_id}")
    logger.info(
        "WS client authenticated (%s) on %s",
        payload.get("email"),
        meeting_id,
    )
    try:
        async for message in pubsub.listen():
            if message["type"] == "message":
                await websocket.send_text(message["data"])
    except WebSocketDisconnect:
        logger.info("WS client disconnected from %s", meeting_id)
    except Exception:
        logger.exception("WS error on %s", meeting_id)
    finally:
        try:
            await pubsub.unsubscribe(f"events:{meeting_id}")
            await pubsub.close()
        except Exception:
            pass
