# backend/app/services/user_seed.py
import logging

from sqlalchemy import select
from sqlalchemy.exc import ProgrammingError

from app.db.session import AsyncSessionLocal
from app.models.user import User, UserRole
from app.security.passwords import hash_password

logger = logging.getLogger(__name__)


async def seed_admin() -> None:
    """Crea el admin inicial si no existe (idempotente y tolerante a migraciones pendientes)."""
    try:
        async with AsyncSessionLocal() as session:
            result = await session.execute(
                select(User).where(User.email == "admin@senati.edu.pe")
            )
            if result.scalar_one_or_none() is not None:
                return
            session.add(
                User(
                    email="admin@senati.edu.pe",
                    full_name="Admin Inicial",
                    hashed_password=hash_password("admin12345"),
                    role=UserRole.ADMIN,
                )
            )
            await session.commit()
            logger.info("Seeded admin user admin@senati.edu.pe / admin12345")
    except ProgrammingError as e:
        # La tabla 'users' aún no existe: falta correr `alembic upgrade head`.
        logger.warning("seed_admin skipped: users table not found (%s)", e.orig)
