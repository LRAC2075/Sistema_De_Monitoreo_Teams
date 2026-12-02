# app/api/routes/ws.py
import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from redis.asyncio import Redis

logger = logging.getLogger(__name__)
router = APIRouter()

@router.websocket("/ws/events/all")
async def all_events_stream(websocket: WebSocket):
    """Stream multiplexado: recibe eventos de TODAS las reuniones activas."""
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
