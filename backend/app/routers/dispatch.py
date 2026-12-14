import logging
import uuid
from collections.abc import Sequence
from datetime import UTC, date, datetime

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import DbSession, DispatchPlanTenant, DispatchReadTenant
from app.core.logging import get_current_request_id, log_structured_event
from app.models.audit import AuditLog
from app.models.dispatch import (
    DailyExpedition,
    ExpeditionStatus,
    LineScheduleTemplate,
    RegularLine,
)
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.schemas.dispatch import (
    DailyExpeditionRead,
    DispatchBoardResponse,
    DispatchDriverBoardRow,
    ExpeditionAssignPayload,
    GenerateExpeditionsRequest,
    GenerateExpeditionsResponse,
    LineScheduleTemplateCreate,
    LineScheduleTemplateRead,
    RegularLineCreate,
    RegularLineRead,
)
from app.schemas.fleet import DriverRead, VehicleRead
from app.services.dispatch_rules import (
    MONTHLY_TARGET_HOURS,
    DispatchRuleError,
    DriverAssignmentCandidate,
    ExpeditionSlot,
    VehicleAssignmentCandidate,
    build_planned_window,
    calculate_duration_minutes,
    calculate_monthly_hours,
    resolve_expedition_status,
    template_applies_to_date,
    validate_expedition_assignment,
)

router = APIRouter(prefix="/api/v1/dispatch", tags=["dispatch"])
logger = logging.getLogger("buswagen.dispatch")

LINE_NOT_FOUND_DETAIL = "Línea regular no encontrada en la organización activa."
EXPEDITION_NOT_FOUND_DETAIL = "Expedición no encontrada en la organización activa."
VEHICLE_NOT_FOUND_DETAIL = (
    "El vehículo seleccionado no pertenece a la organización activa."
)
DRIVER_NOT_FOUND_DETAIL = (
    "El conductor seleccionado no pertenece a la organización activa."
)
ACTIVE_BOARD_STATUSES = frozenset(
    {ExpeditionStatus.IN_PROGRESS, ExpeditionStatus.INCIDENT}
)


def _to_expedition_slot(expedition: DailyExpedition) -> ExpeditionSlot:
    return ExpeditionSlot(
        expedition_id=expedition.id,
        service_code=expedition.service_code,
        planned_start=expedition.planned_start,
        planned_end=expedition.planned_end,
        vehicle_id=expedition.vehicle_id,
        driver_id=expedition.driver_id,
        status=expedition.status,
    )


def _get_month_bounds(target_date: date) -> tuple[datetime, datetime]:
    month_start = datetime(target_date.year, target_date.month, 1, tzinfo=UTC)
    if target_date.month == 12:
        next_month = datetime(target_date.year + 1, 1, 1, tzinfo=UTC)
    else:
        next_month = datetime(target_date.year, target_date.month + 1, 1, tzinfo=UTC)
    return month_start, next_month


def _build_expedition_read(
    expedition: DailyExpedition,
    line: RegularLine,
    vehicle: Vehicle | None,
    driver: Driver | None,
) -> DailyExpeditionRead:
    return DailyExpeditionRead(
        id=expedition.id,
        organization_id=expedition.organization_id,
        line_id=expedition.line_id,
        template_id=expedition.template_id,
        service_date=expedition.service_date,
        service_code=expedition.service_code,
        planned_start=expedition.planned_start,
        planned_end=expedition.planned_end,
        duration_minutes=calculate_duration_minutes(
            expedition.planned_start,
            expedition.planned_end,
        ),
        vehicle_id=expedition.vehicle_id,
        driver_id=expedition.driver_id,
        status=expedition.status,
        notes=expedition.notes,
        version=expedition.version,
        created_at=expedition.created_at,
        line=RegularLineRead.model_validate(line),
        vehicle=VehicleRead.model_validate(vehicle) if vehicle is not None else None,
        driver=DriverRead.model_validate(driver) if driver is not None else None,
    )


def _snapshot_expedition_state(expedition: DailyExpedition) -> dict[str, object]:
    return {
        "vehicle_id": (
            str(expedition.vehicle_id) if expedition.vehicle_id is not None else None
        ),
        "driver_id": (
            str(expedition.driver_id) if expedition.driver_id is not None else None
        ),
        "status": expedition.status.value,
        "notes": expedition.notes,
        "version": expedition.version,
    }


async def _hydrate_expeditions(
    db: AsyncSession,
    organization_id: uuid.UUID,
    expeditions: Sequence[DailyExpedition],
) -> list[DailyExpeditionRead]:
    if not expeditions:
        return []

    line_ids = {exp.line_id for exp in expeditions}
    vehicle_ids = {exp.vehicle_id for exp in expeditions if exp.vehicle_id is not None}
    driver_ids = {exp.driver_id for exp in expeditions if exp.driver_id is not None}

    lines_res = await db.execute(
        select(RegularLine).where(
            RegularLine.organization_id == organization_id,
            RegularLine.id.in_(line_ids),
        )
    )
    lines_by_id = {line.id: line for line in lines_res.scalars().all()}

    vehicles_by_id: dict[uuid.UUID, Vehicle] = {}
    if vehicle_ids:
        vehicles_res = await db.execute(
            select(Vehicle).where(
                Vehicle.organization_id == organization_id,
                Vehicle.id.in_(vehicle_ids),
            )
        )
        vehicles_by_id = {v.id: v for v in vehicles_res.scalars().all()}

    drivers_by_id: dict[uuid.UUID, Driver] = {}
    if driver_ids:
        drivers_res = await db.execute(
            select(Driver).where(
                Driver.organization_id == organization_id,
                Driver.id.in_(driver_ids),
            )
        )
        drivers_by_id = {d.id: d for d in drivers_res.scalars().all()}

    hydrated: list[DailyExpeditionRead] = []
    for exp in expeditions:
        line = lines_by_id.get(exp.line_id)
        if line is None:
            continue
        vehicle = (
            vehicles_by_id.get(exp.vehicle_id) if exp.vehicle_id is not None else None
        )
        driver = (
            drivers_by_id.get(exp.driver_id) if exp.driver_id is not None else None
        )
        hydrated.append(_build_expedition_read(exp, line, vehicle, driver))

    return hydrated


async def _get_org_line_or_404(
    db: AsyncSession,
    organization_id: uuid.UUID,
    line_id: uuid.UUID,
) -> RegularLine:
    result = await db.execute(
        select(RegularLine).where(
            RegularLine.id == line_id,
            RegularLine.organization_id == organization_id,
        )
    )
    line = result.scalar_one_or_none()
    if line is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=LINE_NOT_FOUND_DETAIL,
        )
    return line


async def _load_vehicle_candidate(
    db: AsyncSession,
    vehicle_id: uuid.UUID | None,
) -> VehicleAssignmentCandidate | None:
    if vehicle_id is None:
        return None
    result = await db.execute(select(Vehicle).where(Vehicle.id == vehicle_id))
    vehicle = result.scalar_one_or_none()
    if vehicle is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=VEHICLE_NOT_FOUND_DETAIL,
        )
    return VehicleAssignmentCandidate(
        id=vehicle.id,
        organization_id=vehicle.organization_id,
        fleet_code=vehicle.fleet_code,
        status=vehicle.status,
    )


async def _load_driver_candidate(
    db: AsyncSession,
    driver_id: uuid.UUID | None,
) -> DriverAssignmentCandidate | None:
    if driver_id is None:
        return None
    result = await db.execute(select(Driver).where(Driver.id == driver_id))
    driver = result.scalar_one_or_none()
    if driver is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=DRIVER_NOT_FOUND_DETAIL,
        )
    return DriverAssignmentCandidate(
        id=driver.id,
        organization_id=driver.organization_id,
        employee_code=driver.employee_code,
        full_name=driver.full_name,
        status=driver.status,
    )


async def _list_date_expeditions(
    db: AsyncSession,
    organization_id: uuid.UUID,
    target_date: date,
) -> list[DailyExpedition]:
    result = await db.execute(
        select(DailyExpedition)
        .where(
            DailyExpedition.organization_id == organization_id,
            DailyExpedition.service_date == target_date,
        )
        .order_by(
            DailyExpedition.planned_start.asc(),
            DailyExpedition.service_code.asc(),
        )
    )
    return list(result.scalars().all())


@router.get("/lines")
async def list_regular_lines(
    db: DbSession,
    ctx: DispatchReadTenant,
    include_inactive: bool = False,
) -> list[RegularLineRead]:
    stmt = select(RegularLine).where(
        RegularLine.organization_id == ctx.organization_id
    )
    if not include_inactive:
        stmt = stmt.where(RegularLine.is_active.is_(True))
    stmt = stmt.order_by(RegularLine.line_code.asc())

    result = await db.execute(stmt)
    return [RegularLineRead.model_validate(item) for item in result.scalars().all()]


@router.post("/lines", status_code=status.HTTP_201_CREATED)
async def create_regular_line(
    payload: RegularLineCreate,
    db: DbSession,
    ctx: DispatchPlanTenant,
) -> RegularLineRead:
    line = RegularLine(
        organization_id=ctx.organization_id,
        line_code=payload.line_code,
        name=payload.name,
        origin=payload.origin,
        destination=payload.destination,
        default_depot=payload.default_depot,
        estimated_km=payload.estimated_km,
        estimated_minutes=payload.estimated_minutes,
        is_active=payload.is_active,
    )
    db.add(line)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya existe una línea regular con código '{payload.line_code}'.",
        ) from exc

    await db.refresh(line)
    return RegularLineRead.model_validate(line)


@router.get("/lines/{line_id}/templates")
async def list_line_templates(
    line_id: uuid.UUID,
    db: DbSession,
    ctx: DispatchReadTenant,
    include_inactive: bool = False,
) -> list[LineScheduleTemplateRead]:
    await _get_org_line_or_404(db, ctx.organization_id, line_id)

    stmt = select(LineScheduleTemplate).where(
        LineScheduleTemplate.organization_id == ctx.organization_id,
        LineScheduleTemplate.line_id == line_id,
    )
    if not include_inactive:
        stmt = stmt.where(LineScheduleTemplate.is_active.is_(True))
    stmt = stmt.order_by(
        LineScheduleTemplate.departure_time.asc(),
        LineScheduleTemplate.service_code.asc(),
    )

    result = await db.execute(stmt)
    return [
        LineScheduleTemplateRead.model_validate(item) for item in result.scalars().all()
    ]


@router.post("/lines/{line_id}/templates", status_code=status.HTTP_201_CREATED)
async def create_line_template(
    line_id: uuid.UUID,
    payload: LineScheduleTemplateCreate,
    db: DbSession,
    ctx: DispatchPlanTenant,
) -> LineScheduleTemplateRead:
    await _get_org_line_or_404(db, ctx.organization_id, line_id)

    template = LineScheduleTemplate(
        organization_id=ctx.organization_id,
        line_id=line_id,
        service_code=payload.service_code,
        departure_time=payload.departure_time,
        arrival_time=payload.arrival_time,
        weekdays=payload.weekdays,
        is_active=payload.is_active,
    )
    db.add(template)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Ya existe una plantilla con código de servicio "
                f"'{payload.service_code}'."
            ),
        ) from exc

    await db.refresh(template)
    return LineScheduleTemplateRead.model_validate(template)


@router.post("/expeditions/generate")
async def generate_daily_expeditions(
    payload: GenerateExpeditionsRequest,
    db: DbSession,
    ctx: DispatchPlanTenant,
) -> GenerateExpeditionsResponse:
    templates_res = await db.execute(
        select(LineScheduleTemplate)
        .join(RegularLine, RegularLine.id == LineScheduleTemplate.line_id)
        .where(
            LineScheduleTemplate.organization_id == ctx.organization_id,
            LineScheduleTemplate.is_active.is_(True),
            RegularLine.is_active.is_(True),
        )
        .order_by(
            LineScheduleTemplate.departure_time.asc(),
            LineScheduleTemplate.service_code.asc(),
        )
    )
    applicable_templates = [
        tpl
        for tpl in templates_res.scalars().all()
        if template_applies_to_date(tpl.weekdays, payload.service_date)
    ]

    existing_res = await db.execute(
        select(DailyExpedition.service_code).where(
            DailyExpedition.organization_id == ctx.organization_id,
            DailyExpedition.service_date == payload.service_date,
        )
    )
    existing_codes = set(existing_res.scalars().all())

    created_count = 0
    skipped_count = 0

    for template in applicable_templates:
        if template.service_code in existing_codes:
            skipped_count += 1
            continue

        planned_start, planned_end = build_planned_window(
            payload.service_date,
            template.departure_time,
            template.arrival_time,
        )
        db.add(
            DailyExpedition(
                organization_id=ctx.organization_id,
                line_id=template.line_id,
                template_id=template.id,
                service_date=payload.service_date,
                service_code=template.service_code,
                planned_start=planned_start,
                planned_end=planned_end,
                status=ExpeditionStatus.UNASSIGNED,
            )
        )
        existing_codes.add(template.service_code)
        created_count += 1

    if created_count > 0:
        await db.commit()

    expeditions = await _list_date_expeditions(
        db,
        ctx.organization_id,
        payload.service_date,
    )
    hydrated = await _hydrate_expeditions(db, ctx.organization_id, expeditions)

    return GenerateExpeditionsResponse(
        service_date=payload.service_date,
        created_count=created_count,
        skipped_count=skipped_count,
        expeditions=hydrated,
    )


@router.get("/expeditions")
async def list_daily_expeditions(
    db: DbSession,
    ctx: DispatchReadTenant,
    service_date: date | None = None,
) -> list[DailyExpeditionRead]:
    target_date = service_date or datetime.now(UTC).date()
    expeditions = await _list_date_expeditions(db, ctx.organization_id, target_date)
    return await _hydrate_expeditions(db, ctx.organization_id, expeditions)


@router.patch("/expeditions/{expedition_id}/assign")
async def assign_expedition(
    expedition_id: uuid.UUID,
    payload: ExpeditionAssignPayload,
    db: DbSession,
    ctx: DispatchPlanTenant,
) -> DailyExpeditionRead:
    result = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.id == expedition_id,
            DailyExpedition.organization_id == ctx.organization_id,
        )
    )
    expedition = result.scalar_one_or_none()
    if expedition is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=EXPEDITION_NOT_FOUND_DETAIL,
        )

    if (
        payload.expected_version is not None
        and expedition.version != payload.expected_version
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Conflicto de concurrencia en '{expedition.service_code}': "
                f"la expedición fue modificada por otro usuario "
                f"(versión esperada {payload.expected_version}, "
                f"actual {expedition.version}). Recarga el tablero."
            ),
        )

    previous_state = _snapshot_expedition_state(expedition)

    next_vehicle_id = (
        payload.vehicle_id
        if "vehicle_id" in payload.model_fields_set
        else expedition.vehicle_id
    )
    next_driver_id = (
        payload.driver_id
        if "driver_id" in payload.model_fields_set
        else expedition.driver_id
    )

    vehicle_candidate = await _load_vehicle_candidate(db, next_vehicle_id)
    driver_candidate = await _load_driver_candidate(db, next_driver_id)

    overlapping_res = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.organization_id == ctx.organization_id,
            DailyExpedition.id != expedition.id,
            DailyExpedition.status != ExpeditionStatus.CANCELLED,
            DailyExpedition.planned_start < expedition.planned_end,
            DailyExpedition.planned_end > expedition.planned_start,
        )
    )
    existing_slots = [_to_expedition_slot(item) for item in overlapping_res.scalars()]

    try:
        validate_expedition_assignment(
            organization_id=ctx.organization_id,
            target=_to_expedition_slot(expedition),
            existing_slots=existing_slots,
            vehicle=vehicle_candidate,
            driver=driver_candidate,
        )
    except DispatchRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc

    expedition.vehicle_id = next_vehicle_id
    expedition.driver_id = next_driver_id
    expedition.status = resolve_expedition_status(
        expedition.status,
        next_vehicle_id,
        next_driver_id,
        payload.status,
    )
    if "notes" in payload.model_fields_set:
        expedition.notes = payload.notes
    expedition.version += 1

    db.add(
        AuditLog(
            organization_id=ctx.organization_id,
            actor_role=ctx.role.value,
            action="expedition.assigned",
            entity_type="daily_expedition",
            entity_id=str(expedition.id),
            request_id=get_current_request_id(),
            changes={
                "service_code": expedition.service_code,
                "service_date": expedition.service_date.isoformat(),
                "before": previous_state,
                "after": _snapshot_expedition_state(expedition),
            },
        )
    )

    await db.commit()
    await db.refresh(expedition)

    log_structured_event(
        logger,
        logging.INFO,
        "expedition_assignment_updated",
        organization_slug=ctx.organization_slug,
        actor_role=ctx.role.value,
        service_code=expedition.service_code,
        expedition_version=expedition.version,
        expedition_status=expedition.status.value,
    )

    hydrated = await _hydrate_expeditions(db, ctx.organization_id, [expedition])
    return hydrated[0]


@router.get("/board")
async def get_dispatch_board(
    db: DbSession,
    ctx: DispatchReadTenant,
    service_date: date | None = None,
) -> DispatchBoardResponse:
    target_date = service_date or datetime.now(UTC).date()
    month_start, next_month_start = _get_month_bounds(target_date)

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
    month_exp_res = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.organization_id == ctx.organization_id,
            DailyExpedition.planned_start >= month_start,
            DailyExpedition.planned_start < next_month_start,
            DailyExpedition.status != ExpeditionStatus.CANCELLED,
        )
    )

    vehicles = list(vehicles_res.scalars().all())
    drivers = list(drivers_res.scalars().all())
    monthly_slots = [_to_expedition_slot(item) for item in month_exp_res.scalars()]

    day_expeditions = await _list_date_expeditions(
        db,
        ctx.organization_id,
        target_date,
    )
    hydrated_day = await _hydrate_expeditions(db, ctx.organization_id, day_expeditions)

    unassigned = [
        exp
        for exp in hydrated_day
        if exp.driver_id is None and exp.status != ExpeditionStatus.CANCELLED
    ]

    driver_rows: list[DispatchDriverBoardRow] = []
    for driver in drivers:
        monthly_minutes, progress_percent = calculate_monthly_hours(
            monthly_slots,
            driver.id,
            target_date.year,
            target_date.month,
        )
        driver_day_exps = [
            exp
            for exp in hydrated_day
            if exp.driver_id == driver.id and exp.status != ExpeditionStatus.CANCELLED
        ]
        active_exps = [
            exp for exp in driver_day_exps if exp.status in ACTIVE_BOARD_STATUSES
        ]
        upcoming_exps = [
            exp for exp in driver_day_exps if exp.status == ExpeditionStatus.SCHEDULED
        ]
        driver_rows.append(
            DispatchDriverBoardRow(
                driver=DriverRead.model_validate(driver),
                monthly_minutes=monthly_minutes,
                monthly_hours_target=MONTHLY_TARGET_HOURS,
                monthly_hours_percent=progress_percent,
                active_expeditions=active_exps,
                upcoming_expeditions=upcoming_exps,
            )
        )

    return DispatchBoardResponse(
        organization_slug=ctx.organization_slug,
        organization_name=ctx.organization_name,
        active_role=ctx.role,
        service_date=target_date,
        drivers_count=len(drivers),
        available_drivers_count=sum(
            1 for d in drivers if d.status == DriverStatus.AVAILABLE
        ),
        active_vehicles_count=sum(
            1 for v in vehicles if v.status == VehicleStatus.ACTIVE
        ),
        total_vehicles_count=len(vehicles),
        drivers=driver_rows,
        unassigned_expeditions=unassigned,
        vehicles=[VehicleRead.model_validate(v) for v in vehicles],
    )