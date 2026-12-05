# backend/alembic/env.py
import os
from logging.config import fileConfig

import app.models  # noqa: F401
from alembic import context

# Importa la Base y TODOS los modelos para que Alembic los detecte
from app.db.base import Base
from sqlalchemy import engine_from_config, pool

# Asegúrate de importar cada módulo de modelos que crees:
# from app.models import transcript  # (cuando tengas modelos ORM)

# Configuración de Alembic
config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# target_metadata es lo que Alembic compara con la BD para autogenerar migraciones
target_metadata = Base.metadata

# --- Resolución de la URL de la base de datos ---
# Prioridad: variable de entorno -> valor de alembic.ini
db_url = os.getenv(
    "ALEMBIC_DATABASE_URL",
    config.get_main_option("sqlalchemy.url"),
)

if not db_url:
    raise RuntimeError(
        "No se encontró la URL de la base de datos. "
        "Define ALEMBIC_DATABASE_URL o configura sqlalchemy.url en alembic.ini."
    )

# Alembic requiere un driver SÍNCRONO (psycopg2)
# Convertimos la URL si viene en formato asíncrono (asyncpg)
if db_url.startswith("postgresql+asyncpg://"):
    db_url = db_url.replace("postgresql+asyncpg://", "postgresql+psycopg2://")
elif db_url.startswith("postgresql://"):
    db_url = db_url.replace("postgresql://", "postgresql+psycopg2://")

config.set_main_option("sqlalchemy.url", db_url)


def run_migrations_offline() -> None:
    """Ejecuta migraciones en modo 'offline' (solo genera SQL)."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Ejecuta migraciones en modo 'online' (conexión real)."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
