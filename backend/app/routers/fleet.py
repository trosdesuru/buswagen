from fastapi import APIRouter, HTTPException, status

from app.core.deps import DbSession, FleetReadTenant, FleetWriteTenant
from app.models.fleet import DriverStatus, VehicleStatus
from app.schemas.fleet import (
    DriverCreate,
    DriverRead,
    FleetOverviewResponse,
    VehicleCreate,
    VehicleRead,
)
from app.services import fleet_service
from app.services.fleet_service import FleetServiceError

router = APIRouter(prefix="/api/v1/fleet", tags=["fleet"])


@router.get("/overview")
async def get_fleet_overview(
    db: DbSession,
    ctx: FleetReadTenant,
) -> FleetOverviewResponse:
    return await fleet_service.get_fleet_overview(db, ctx)


@router.get("/vehicles")
async def list_vehicles(
    db: DbSession,
    ctx: FleetReadTenant,
    vehicle_status: VehicleStatus | None = None,
) -> list[VehicleRead]:
    return await fleet_service.list_vehicles(
        db,
        ctx.organization_id,
        vehicle_status=vehicle_status,
    )


@router.post("/vehicles", status_code=status.HTTP_201_CREATED)
async def create_vehicle(
    payload: VehicleCreate,
    db: DbSession,
    ctx: FleetWriteTenant,
) -> VehicleRead:
    try:
        return await fleet_service.create_vehicle(db, ctx, payload)
    except FleetServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.get("/drivers")
async def list_drivers(
    db: DbSession,
    ctx: FleetReadTenant,
    driver_status: DriverStatus | None = None,
) -> list[DriverRead]:
    return await fleet_service.list_drivers(
        db,
        ctx.organization_id,
        driver_status=driver_status,
    )


@router.post("/drivers", status_code=status.HTTP_201_CREATED)
async def create_driver(
    payload: DriverCreate,
    db: DbSession,
    ctx: FleetWriteTenant,
) -> DriverRead:
    try:
        return await fleet_service.create_driver(db, ctx, payload)
    except FleetServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc