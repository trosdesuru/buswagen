import logging
import uuid

from fastapi import status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import TenantContext
from app.core.logging import log_structured_event
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.schemas.fleet import (
    DriverCreate,
    DriverRead,
    FleetOverviewResponse,
    VehicleCreate,
    VehicleRead,
)

logger = logging.getLogger("buswagen.fleet")


class FleetServiceError(ValueError):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


async def get_fleet_overview(
    db: AsyncSession,
    ctx: TenantContext,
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


async def list_vehicles(
    db: AsyncSession,
    organization_id: uuid.UUID,
    vehicle_status: VehicleStatus | None = None,
) -> list[VehicleRead]:
    stmt = select(Vehicle).where(Vehicle.organization_id == organization_id)
    if vehicle_status is not None:
        stmt = stmt.where(Vehicle.status == vehicle_status)
    stmt = stmt.order_by(Vehicle.fleet_code.asc())

    result = await db.execute(stmt)
    return [VehicleRead.model_validate(item) for item in result.scalars().all()]


async def create_vehicle(
    db: AsyncSession,
    ctx: TenantContext,
    payload: VehicleCreate,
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
        raise FleetServiceError(
            status.HTTP_409_CONFLICT,
            f"Ya existe un vehículo con matrícula '{payload.plate_number}'.",
        ) from exc

    await db.refresh(vehicle)
    log_structured_event(
        logger,
        logging.INFO,
        "fleet_vehicle_created",
        organization_slug=ctx.organization_slug,
        actor_role=ctx.role.value,
        fleet_code=vehicle.fleet_code,
    )
    return VehicleRead.model_validate(vehicle)


async def list_drivers(
    db: AsyncSession,
    organization_id: uuid.UUID,
    driver_status: DriverStatus | None = None,
) -> list[DriverRead]:
    stmt = select(Driver).where(Driver.organization_id == organization_id)
    if driver_status is not None:
        stmt = stmt.where(Driver.status == driver_status)
    stmt = stmt.order_by(Driver.employee_code.asc())

    result = await db.execute(stmt)
    return [DriverRead.model_validate(item) for item in result.scalars().all()]


async def create_driver(
    db: AsyncSession,
    ctx: TenantContext,
    payload: DriverCreate,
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
        raise FleetServiceError(
            status.HTTP_409_CONFLICT,
            f"Ya existe un conductor con código '{payload.employee_code}'.",
        ) from exc

    await db.refresh(driver)
    log_structured_event(
        logger,
        logging.INFO,
        "fleet_driver_created",
        organization_slug=ctx.organization_slug,
        actor_role=ctx.role.value,
        employee_code=driver.employee_code,
    )
    return DriverRead.model_validate(driver)