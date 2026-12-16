from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.logging import (
    RequestTelemetryMiddleware,
    configure_structured_logging,
)
from app.db.seed_demo import seed_demo_tenant
from app.db.session import AsyncSessionLocal, async_engine, init_db
from app.routers.dispatch import router as dispatch_router
from app.routers.documents import router as documents_router
from app.routers.events import router as events_router
from app.routers.fleet import router as fleet_router
from app.routers.incident import router as incident_router
from app.routers.leads import router as leads_router
from app.routers.timesheet import router as timesheet_router

configure_structured_logging(debug=settings.DEBUG)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    await init_db()
    if settings.DEMO_MODE_ENABLED:
        async with AsyncSessionLocal() as session:
            await seed_demo_tenant(session)
    try:
        yield
    finally:
        await async_engine.dispose()


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    version="0.1.0",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    lifespan=lifespan,
)

app.add_middleware(RequestTelemetryMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "Content-Disposition"],
)

app.include_router(leads_router)
app.include_router(fleet_router)
app.include_router(dispatch_router)
app.include_router(documents_router)
app.include_router(incident_router)
app.include_router(events_router)
app.include_router(timesheet_router)


@app.get("/health", tags=["system"])
async def health_check() -> dict[str, str | bool]:
    return {
        "status": "ok",
        "service": "buswagen-backend",
        "environment": settings.APP_ENV,
        "demo_mode": settings.DEMO_MODE_ENABLED,
    }