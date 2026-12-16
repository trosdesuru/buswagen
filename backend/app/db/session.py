from collections.abc import AsyncGenerator
from importlib import import_module

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.core.config import settings

async_engine = create_async_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
)

AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session


async def init_db() -> None:
    for model_module in (
        "app.models.audit",
        "app.models.dispatch",
        "app.models.fleet",
        "app.models.incident",
        "app.models.lead",
        "app.models.organization",
        "app.models.timesheet",
        "app.models.user",
    ):
        import_module(model_module)

    async with async_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)