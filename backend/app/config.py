from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DEV_MODE: bool = True
    JWT_AUDIENCE: str = ""
    JWT_ISSUER: str = ""
    DATABASE_URL: str = "postgresql://user:password@db:5432/transcripts"
    REDIS_URL: str = "redis://redis:6379/0"
    SILENCE_THRESHOLD_SECONDS: float = 10.0  # dev; producción: 30-60

    class Config:
        env_file = ".env"


settings = Settings()
