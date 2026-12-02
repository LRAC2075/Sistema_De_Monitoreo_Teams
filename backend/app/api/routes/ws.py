# app/api/routes/ws.py
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from redis.asyncio import Redis

logger = logging.getLogger(__name__)
router = APIRouter()


@router.websocket("/ws/meetings/{meeting_id}")
async def meeting_stream(websocket: WebSocket, meeting_id: str):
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
