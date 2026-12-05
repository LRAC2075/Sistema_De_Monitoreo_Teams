# main.py
import asyncio
import logging
from contextlib import asynccontextmanager

from app.api.routes import auth, dashboard, dev, meetings, rubric, ws
from app.config import settings
from app.services.meeting_scheduler import scheduler_loop
from app.services.orchestrator import Orchestrator
from app.services.rubric_seed import seed_rubric_template
from app.services.seed import seed_dev_meetings
from app.services.user_seed import seed_admin
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from redis.asyncio import Redis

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
        await seed_rubric_template()
    await seed_admin()

    orchestrator = Orchestrator(redis, threshold_seconds=settings.SILENCE_THRESHOLD_SECONDS)
    await orchestrator.start()
    app.state.orchestrator = orchestrator

    scheduler_task = asyncio.create_task(scheduler_loop(), name="meeting-scheduler")
    app.state.scheduler_task = scheduler_task

    try:
        yield
    finally:
        scheduler_task.cancel()
        try:
            await scheduler_task
        except asyncio.CancelledError:
            pass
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

# Routers:
app.include_router(auth.router)
app.include_router(ws.router)
app.include_router(dev.router)
app.include_router(meetings.router)
app.include_router(rubric.router)
app.include_router(dashboard.router)

@app.get("/")
def root():
    return {"status": "ok", "service": "backend"}


@app.get("/health")
def health():
    return {"status": "healthy"}
