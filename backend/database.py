from __future__ import annotations
"""Async SQLAlchemy engine and session management."""

from urllib.parse import urlparse, urlunparse
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from config import get_settings

settings = get_settings()

_raw_url = settings.database_url or "sqlite+aiosqlite:///./joy_journal_dev.db"
_parsed = urlparse(_raw_url)
_is_postgres = _parsed.scheme.startswith("postgresql")
_needs_ssl = _is_postgres and bool(_parsed.query)

_db_url = urlunparse(_parsed._replace(query="")) if _is_postgres else _raw_url
_connect_args = {"ssl": True} if _needs_ssl else {}

_engine_kwargs = {"echo": False, "connect_args": _connect_args}
if _is_postgres:
    _engine_kwargs.update(
        {
            "pool_size": 10,
            "max_overflow": 20,
            "pool_pre_ping": True,
            "pool_recycle": 3600,
        }
    )

engine = create_async_engine(_db_url, **_engine_kwargs)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def init_db() -> None:
    """Ensure pgvector extension exists on Postgres; schema is managed via Alembic."""
    if engine.dialect.name == "postgresql":
        async with engine.begin() as conn:
            await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
    else:
        # Local SQLite dev convenience only; production/Postgres uses Alembic migrations.
        import models  # noqa: F401
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)


async def get_db() -> AsyncSession:
    """Dependency that yields an async database session."""
    async with async_session() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
