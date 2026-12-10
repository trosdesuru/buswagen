from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.deps import DbSession, FleetReadTenant, FleetWriteTenant
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.schemas.fleet import (
    DriverCreate,
    DriverRead,
    FleetOverviewResponse,
    VehicleCreate,
    VehicleRead,
)

router = APIRouter(prefix="/api/v1/fleet", tags=["fleet"])


@router.get("/overview", response_model=FleetOverviewResponse)
async def get_fleet_overview(
    db: DbSession,
    ctx: FleetReadTenant,
) -> FleetOverviewResponse:
    vehicles_res = await db.execute(
        select(Vehicle)
        .where(Vehicle.organization_id == ctx.organization_id)
        .order_by(Vehicle.fleet_code.asc())
    )
    drivers_res = await db.execute(
        select(Driver)
        .where(Driver.organization_id == ctx.organization_id)
        .order_by(Driver.employee_code.asc())
    )

    vehicles = [VehicleRead.model_validate(v) for v in vehicles_res.scalars().all()]
    drivers = [DriverRead.model_validate(d) for d in drivers_res.scalars().all()]

    return FleetOverviewResponse(
        organization_slug=ctx.organization_slug,
        organization_name=ctx.organization_name,
        active_role=ctx.role,
        vehicles=vehicles,
        drivers=drivers,
    )


@router.get("/vehicles", response_model=list[VehicleRead])
async def list_vehicles(
    db: DbSession,
    ctx: FleetReadTenant,
    vehicle_status: VehicleStatus | None = None,
) -> list[VehicleRead]:
    stmt = select(Vehicle).where(Vehicle.organization_id == ctx.organization_id)
    if vehicle_status is not None:
        stmt = stmt.where(Vehicle.status == vehicle_status)
    stmt = stmt.order_by(Vehicle.fleet_code.asc())

    result = await db.execute(stmt)
    return [VehicleRead.model_validate(item) for item in result.scalars().all()]


@router.post(
    "/vehicles",
    response_model=VehicleRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_vehicle(
    payload: VehicleCreate,
    db: DbSession,
    ctx: FleetWriteTenant,
) -> VehicleRead:
    vehicle = Vehicle(
        organization_id=ctx.organization_id,
        fleet_code=payload.fleet_code,
        plate_number=payload.plate_number,
        model_name=payload.model_name,
        capacity=payload.capacity,
        depot_name=payload.depot_name,
        status=payload.status,
    )
    db.add(vehicle)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya existe un vehículo con matrícula '{payload.plate_number}'.",
        ) from exc

    await db.refresh(vehicle)
    return VehicleRead.model_validate(vehicle)


@router.get("/drivers", response_model=list[DriverRead])
async def list_drivers(
    db: DbSession,
    ctx: FleetReadTenant,
    driver_status: DriverStatus | None = None,
) -> list[DriverRead]:
    stmt = select(Driver).where(Driver.organization_id == ctx.organization_id)
    if driver_status is not None:
        stmt = stmt.where(Driver.status == driver_status)
    stmt = stmt.order_by(Driver.employee_code.asc())

    result = await db.execute(stmt)
    return [DriverRead.model_validate(item) for item in result.scalars().all()]


@router.post(
    "/drivers",
    response_model=DriverRead,
    status_code=status.HTTP_201_CREATED,
)
async def create_driver(
    payload: DriverCreate,
    db: DbSession,
    ctx: FleetWriteTenant,
) -> DriverRead:
    driver = Driver(
        organization_id=ctx.organization_id,
        employee_code=payload.employee_code,
        full_name=payload.full_name,
        license_number=payload.license_number,
        phone=payload.phone,
        status=payload.status,
    )
    db.add(driver)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Ya existe un conductor con código '{payload.employee_code}'."
            ),
        ) from exc

    await db.refresh(driver)
    return DriverRead.model_validate(driver)