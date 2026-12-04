# app/api/routes/ws.py
import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from redis.asyncio import Redis

from app.security.jwt import decode_token

logger = logging.getLogger(__name__)
router = APIRouter()

# Función auxiliar
async def _validate_ws_token(websocket: WebSocket) -> bool:
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=4401)  # 4401 = Unauthorized
        return False
    payload = decode_token(token)
    if payload is None:
        await websocket.close(code=4401)
        return False
    return True

@router.websocket("/ws/events/all")
async def all_events_stream(websocket: WebSocket):
    """Stream multiplexado: recibe eventos de TODAS las reuniones activas."""
    if not await _validate_ws_token(websocket):
        return
    await websocket.accept()
    redis: Redis = websocket.app.state.redis
    pubsub = redis.pubsub()
    await pubsub.psubscribe("events:*")
    logger.info("Multiplexed WS client connected")
    try:
        async for message in pubsub.listen():
            if message["type"] != "pmessage":
                continue
            channel = message["channel"]
            external_id = channel.split(":", 1)[1] if ":" in channel else channel
            try:
                payload = json.loads(message["data"])
            except Exception:
                continue
            # Envolvemos con el meeting_id del canal para que el frontend
            # sepa a qué reunión pertenece cada evento.
            payload["meeting_id"] = external_id
            await websocket.send_json(payload)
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
    if not await _validate_ws_token(websocket):
        return
    await websocket.accept()
    redis: Redis = websocket.app.state.redis
    pubsub = redis.pubsub()
    await pubsub.subscribe(f"events:{meeting_id}")
    logger.info("WS client connected to %s", meeting_id)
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
