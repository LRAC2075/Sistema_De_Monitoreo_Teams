from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DEV_MODE: bool = True
    DATABASE_URL: str = "postgresql://user:password@db:5432/transcripts"
    REDIS_URL: str = "redis://redis:6379/0"
    SILENCE_THRESHOLD_SECONDS: float = 10.0

    ALERT_THRESHOLD_SECONDS: float = 120.0    # alerta crítica
    ALERT_WATCHDOG_INTERVAL: int = 30         # cada cuántos segundos revisar

    # Auth
    JWT_SECRET: str = "change-me-in-production-please"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 8  # 8 horas

    class Config:
        env_file = ".env"

settings = Settings()
