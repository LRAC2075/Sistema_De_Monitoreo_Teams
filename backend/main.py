# main.py
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from redis.asyncio import Redis

from app.api.routes import dev, meetings, ws
from app.services.seed import seed_dev_meetings
from app.config import settings
from app.services.orchestrator import Orchestrator

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    redis = Redis.from_url(settings.REDIS_URL, decode_responses=True)
    await redis.ping()
    app.state.redis = redis
    logger.info("Redis connected")

    # Seed de datos de prueba (idempotente)
    if settings.DEV_MODE:
        await seed_dev_meetings()

    orchestrator = Orchestrator(redis, threshold_seconds=settings.SILENCE_THRESHOLD_SECONDS)
    await orchestrator.start()
    app.state.orchestrator = orchestrator

    try:
        yield
    finally:
        await orchestrator.stop()
        await redis.aclose()
        logger.info("Shutdown complete")


app = FastAPI(title="Sistema de Monitoreo Teams", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ws.router)
app.include_router(dev.router)
app.include_router(meetings.router)

@app.get("/")
def root():
    return {"status": "ok", "service": "backend"}


@app.get("/health")
def health():
    return {"status": "healthy"}
