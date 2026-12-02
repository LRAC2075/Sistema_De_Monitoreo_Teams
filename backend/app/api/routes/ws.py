# backend/app/api/routes/ws.py
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from redis.asyncio import Redis

router = APIRouter()

@router.websocket("/ws/meetings/{meeting_id}")
async def meeting_stream(websocket: WebSocket, meeting_id: str):
    await websocket.accept()
    redis: Redis = websocket.app.state.redis
    pubsub = redis.pubsub()
    await pubsub.subscribe(f"transcript:{meeting_id}")
    try:
        async for message in pubsub.listen():
            if message["type"] == "message":
                await websocket.send_text(message["data"].decode())
    except WebSocketDisconnect:
        pass
    finally:
        await pubsub.unsubscribe(f"transcript:{meeting_id}")
        await pubsub.close()
