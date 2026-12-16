import logging
import uuid
from collections.abc import Sequence
from datetime import UTC, date, datetime

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import TenantContext
from app.core.events import TenantEvent, tenant_event_broker
from app.core.logging import get_current_request_id, log_structured_event
from app.models.audit import AuditLog
from app.models.dispatch import DailyExpedition, ExpeditionStatus, RegularLine
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.models.incident import (
    IncidentSeverity,
    IncidentStatus,
    OperationalIncident,
)
from app.models.user import UserRole
from app.schemas.dispatch import DailyExpeditionRead, RegularLineRead
from app.schemas.fleet import DriverRead, VehicleRead
from app.schemas.incident import (
    DriverReliefCandidateRead,
    IncidentCreatePayload,
    IncidentResolvePayload,
    IncidentsOverviewResponse,
    OperationalIncidentRead,
    ReliefCandidatesResponse,
    VehicleReliefCandidateRead,
)
from app.services.dispatch_rules import (
    DriverAssignmentCandidate,
    ExpeditionSlot,
    VehicleAssignmentCandidate,
    calculate_duration_minutes,
    calculate_monthly_hours,
)
from app.services.incident_rules import (
    IncidentRuleError,
    ReliefDriverPoolItem,
    ReliefVehiclePoolItem,
    rank_relief_drivers,
    rank_relief_vehicles,
    resolve_post_incident_expedition_status,
    validate_hot_swap_resolution,
    validate_incident_reportable,
    validate_incident_transition,
)

logger = logging.getLogger("buswagen.incidents")

ENTITY_TYPE_INCIDENT = "operational_incident"
INCIDENT_NOT_FOUND_DETAIL = "Incidencia no encontrada en la organización activa."
EXPEDITION_NOT_FOUND_DETAIL = "Expedición no encontrada en la organización activa."
VEHICLE_NOT_FOUND_DETAIL = (
    "El vehículo de relevo seleccionado no existe en el sistema."
)
DRIVER_NOT_FOUND_DETAIL = (
    "El conductor de relevo seleccionado no existe en el sistema."
)

REPORT_INCIDENT_ROLES = frozenset(
    {
        UserRole.ADMIN,
        UserRole.TRAFFIC_MANAGER,
        UserRole.INSPECTOR,
        UserRole.SUB_INSPECTOR,
        UserRole.DRIVER,
    }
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


def _add_if_present(target: set[uuid.UUID], value: uuid.UUID | None) -> None:
    if value is not None:
        target.add(value)


def _snapshot_incident_state(
    incident: OperationalIncident,
    expedition: DailyExpedition,
) -> dict[str, object]:
    return {
        "incident_status": incident.status.value,
        "incident_version": incident.version,
        "replacement_vehicle_id": (
            str(incident.replacement_vehicle_id)
            if incident.replacement_vehicle_id is not None
            else None
        ),
        "replacement_driver_id": (
            str(incident.replacement_driver_id)
            if incident.replacement_driver_id is not None
            else None
        ),
        "expedition_status": expedition.status.value,
        "expedition_vehicle_id": (
            str(expedition.vehicle_id) if expedition.vehicle_id is not None else None
        ),
        "expedition_driver_id": (
            str(expedition.driver_id) if expedition.driver_id is not None else None
        ),
        "expedition_version": expedition.version,
    }


def _collect_related_resource_ids(
    incidents: Sequence[OperationalIncident],
    expeditions_by_id: dict[uuid.UUID, DailyExpedition],
) -> tuple[set[uuid.UUID], set[uuid.UUID], set[uuid.UUID]]:
    line_ids: set[uuid.UUID] = set()
    vehicle_ids: set[uuid.UUID] = set()
    driver_ids: set[uuid.UUID] = set()

    for exp in expeditions_by_id.values():
        line_ids.add(exp.line_id)
        _add_if_present(vehicle_ids, exp.vehicle_id)
        _add_if_present(driver_ids, exp.driver_id)

    for inc in incidents:
        _add_if_present(vehicle_ids, inc.original_vehicle_id)
        _add_if_present(vehicle_ids, inc.replacement_vehicle_id)
        _add_if_present(driver_ids, inc.original_driver_id)
        _add_if_present(driver_ids, inc.replacement_driver_id)

    return line_ids, vehicle_ids, driver_ids


def _validate_optional_vehicle(
    vehicles_by_id: dict[uuid.UUID, Vehicle],
    vehicle_id: uuid.UUID | None,
) -> VehicleRead | None:
    if vehicle_id is None:
        return None
    vehicle = vehicles_by_id.get(vehicle_id)
    return VehicleRead.model_validate(vehicle) if vehicle is not None else None


def _validate_optional_driver(
    drivers_by_id: dict[uuid.UUID, Driver],
    driver_id: uuid.UUID | None,
) -> DriverRead | None:
    if driver_id is None:
        return None
    driver = drivers_by_id.get(driver_id)
    return DriverRead.model_validate(driver) if driver is not None else None


def _build_expedition_read(
    exp: DailyExpedition,
    line: RegularLine,
    vehicles_by_id: dict[uuid.UUID, Vehicle],
    drivers_by_id: dict[uuid.UUID, Driver],
) -> DailyExpeditionRead:
    return DailyExpeditionRead(
        id=exp.id,
        organization_id=exp.organization_id,
        line_id=exp.line_id,
        template_id=exp.template_id,
        service_date=exp.service_date,
        service_code=exp.service_code,
        planned_start=exp.planned_start,
        planned_end=exp.planned_end,
        duration_minutes=calculate_duration_minutes(
            exp.planned_start,
            exp.planned_end,
        ),
        vehicle_id=exp.vehicle_id,
        driver_id=exp.driver_id,
        status=exp.status,
        notes=exp.notes,
        version=exp.version,
        created_at=exp.created_at,
        line=RegularLineRead.model_validate(line),
        vehicle=_validate_optional_vehicle(vehicles_by_id, exp.vehicle_id),
        driver=_validate_optional_driver(drivers_by_id, exp.driver_id),
    )


def _build_incident_read(
    inc: OperationalIncident,
    exp: DailyExpedition,
    line: RegularLine,
    vehicles_by_id: dict[uuid.UUID, Vehicle],
    drivers_by_id: dict[uuid.UUID, Driver],
) -> OperationalIncidentRead:
    return OperationalIncidentRead(
        id=inc.id,
        organization_id=inc.organization_id,
        expedition_id=inc.expedition_id,
        incident_type=inc.incident_type,
        severity=inc.severity,
        status=inc.status,
        title=inc.title,
        description=inc.description,
        reported_by_role=inc.reported_by_role,
        original_vehicle_id=inc.original_vehicle_id,
        original_driver_id=inc.original_driver_id,
        replacement_vehicle_id=inc.replacement_vehicle_id,
        replacement_driver_id=inc.replacement_driver_id,
        resolution_notes=inc.resolution_notes,
        reported_at=inc.reported_at,
        resolved_at=inc.resolved_at,
        version=inc.version,
        expedition=_build_expedition_read(exp, line, vehicles_by_id, drivers_by_id),
        original_vehicle=_validate_optional_vehicle(
            vehicles_by_id,
            inc.original_vehicle_id,
        ),
        original_driver=_validate_optional_driver(
            drivers_by_id,
            inc.original_driver_id,
        ),
        replacement_vehicle=_validate_optional_vehicle(
            vehicles_by_id,
            inc.replacement_vehicle_id,
        ),
        replacement_driver=_validate_optional_driver(
            drivers_by_id,
            inc.replacement_driver_id,
        ),
    )


async def _load_related_entities(
    db: AsyncSession,
    organization_id: uuid.UUID,
    line_ids: set[uuid.UUID],
    vehicle_ids: set[uuid.UUID],
    driver_ids: set[uuid.UUID],
) -> tuple[
    dict[uuid.UUID, RegularLine],
    dict[uuid.UUID, Vehicle],
    dict[uuid.UUID, Driver],
]:
    lines_by_id: dict[uuid.UUID, RegularLine] = {}
    if line_ids:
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

    return lines_by_id, vehicles_by_id, drivers_by_id


async def _hydrate_incidents(
    db: AsyncSession,
    organization_id: uuid.UUID,
    incidents: Sequence[OperationalIncident],
) -> list[OperationalIncidentRead]:
    if not incidents:
        return []

    expedition_ids = {inc.expedition_id for inc in incidents}
    exp_res = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.organization_id == organization_id,
            DailyExpedition.id.in_(expedition_ids),
        )
    )
    expeditions_by_id = {exp.id: exp for exp in exp_res.scalars().all()}

    line_ids, vehicle_ids, driver_ids = _collect_related_resource_ids(
        incidents,
        expeditions_by_id,
    )
    lines_by_id, vehicles_by_id, drivers_by_id = await _load_related_entities(
        db,
        organization_id,
        line_ids,
        vehicle_ids,
        driver_ids,
    )

    hydrated: list[OperationalIncidentRead] = []
    for inc in incidents:
        exp = expeditions_by_id.get(inc.expedition_id)
        if exp is None:
            continue
        line = lines_by_id.get(exp.line_id)
        if line is None:
            continue
        hydrated.append(
            _build_incident_read(inc, exp, line, vehicles_by_id, drivers_by_id)
        )

    return hydrated


async def _get_org_incident_or_404(
    db: AsyncSession,
    organization_id: uuid.UUID,
    incident_id: uuid.UUID,
) -> OperationalIncident:
    result = await db.execute(
        select(OperationalIncident).where(
            OperationalIncident.id == incident_id,
            OperationalIncident.organization_id == organization_id,
        )
    )
    incident = result.scalar_one_or_none()
    if incident is None:
        raise IncidentRuleError(status.HTTP_404_NOT_FOUND, INCIDENT_NOT_FOUND_DETAIL)
    return incident


async def _get_org_expedition_or_404(
    db: AsyncSession,
    organization_id: uuid.UUID,
    expedition_id: uuid.UUID,
) -> DailyExpedition:
    result = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.id == expedition_id,
            DailyExpedition.organization_id == organization_id,
        )
    )
    expedition = result.scalar_one_or_none()
    if expedition is None:
        raise IncidentRuleError(status.HTTP_404_NOT_FOUND, EXPEDITION_NOT_FOUND_DETAIL)
    return expedition


async def _load_vehicle_for_relief(
    db: AsyncSession,
    vehicle_id: uuid.UUID | None,
) -> tuple[Vehicle | None, VehicleAssignmentCandidate | None]:
    if vehicle_id is None:
        return None, None
    result = await db.execute(select(Vehicle).where(Vehicle.id == vehicle_id))
    vehicle = result.scalar_one_or_none()
    if vehicle is None:
        raise IncidentRuleError(status.HTTP_404_NOT_FOUND, VEHICLE_NOT_FOUND_DETAIL)
    return (
        vehicle,
        VehicleAssignmentCandidate(
            id=vehicle.id,
            organization_id=vehicle.organization_id,
            fleet_code=vehicle.fleet_code,
            status=vehicle.status,
        ),
    )


async def _load_driver_for_relief(
    db: AsyncSession,
    driver_id: uuid.UUID | None,
) -> tuple[Driver | None, DriverAssignmentCandidate | None]:
    if driver_id is None:
        return None, None
    result = await db.execute(select(Driver).where(Driver.id == driver_id))
    driver = result.scalar_one_or_none()
    if driver is None:
        raise IncidentRuleError(status.HTTP_404_NOT_FOUND, DRIVER_NOT_FOUND_DETAIL)
    return (
        driver,
        DriverAssignmentCandidate(
            id=driver.id,
            organization_id=driver.organization_id,
            employee_code=driver.employee_code,
            full_name=driver.full_name,
            status=driver.status,
        ),
    )


async def _load_overlapping_slots(
    db: AsyncSession,
    organization_id: uuid.UUID,
    expedition: DailyExpedition,
) -> list[ExpeditionSlot]:
    result = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.organization_id == organization_id,
            DailyExpedition.id != expedition.id,
            DailyExpedition.status != ExpeditionStatus.CANCELLED,
            DailyExpedition.planned_start < expedition.planned_end,
            DailyExpedition.planned_end > expedition.planned_start,
        )
    )
    return [_to_expedition_slot(item) for item in result.scalars().all()]


def _assert_incident_version(
    incident: OperationalIncident,
    expected_version: int | None,
) -> None:
    if expected_version is not None and incident.version != expected_version:
        raise IncidentRuleError(
            status.HTTP_409_CONFLICT,
            (
                f"Conflicto de concurrencia en incidencia '{incident.title}': "
                f"fue modificada por otro usuario (versión esperada "
                f"{expected_version}, actual {incident.version})."
            ),
        )


def _compute_next_resource_id(
    current_id: uuid.UUID | None,
    replacement_id: uuid.UUID | None,
    original_id: uuid.UUID | None,
    clear_original: bool,
) -> uuid.UUID | None:
    if replacement_id is not None:
        return replacement_id
    if clear_original and current_id == original_id:
        return None
    return current_id


def _activate_replacement_resources(
    repl_vehicle: Vehicle | None,
    repl_driver: Driver | None,
    next_expedition_status: ExpeditionStatus,
) -> None:
    if repl_vehicle is not None and repl_vehicle.status == VehicleStatus.RESERVE:
        repl_vehicle.status = VehicleStatus.ACTIVE

    if (
        repl_driver is not None
        and repl_driver.status == DriverStatus.AVAILABLE
        and next_expedition_status == ExpeditionStatus.IN_PROGRESS
    ):
        repl_driver.status = DriverStatus.ON_DUTY


def _apply_incident_resolution_fields(
    incident: OperationalIncident,
    payload: IncidentResolvePayload,
) -> None:
    incident.status = payload.status
    if payload.replacement_vehicle_id is not None:
        incident.replacement_vehicle_id = payload.replacement_vehicle_id
    if payload.replacement_driver_id is not None:
        incident.replacement_driver_id = payload.replacement_driver_id
    if "resolution_notes" in payload.model_fields_set:
        incident.resolution_notes = payload.resolution_notes
    if payload.status == IncidentStatus.RESOLVED:
        incident.resolved_at = datetime.now(UTC)
    incident.version += 1


async def get_incidents_overview(
    db: AsyncSession,
    ctx: TenantContext,
    incident_status: IncidentStatus | None = None,
    severity: IncidentSeverity | None = None,
    service_date: date | None = None,
) -> IncidentsOverviewResponse:
    stmt = select(OperationalIncident).where(
        OperationalIncident.organization_id == ctx.organization_id
    )
    if service_date is not None:
        stmt = stmt.join(
            DailyExpedition,
            DailyExpedition.id == OperationalIncident.expedition_id,
        ).where(DailyExpedition.service_date == service_date)

    stmt = stmt.order_by(OperationalIncident.reported_at.desc())
    result = await db.execute(stmt)
    all_incidents = list(result.scalars().all())

    open_count = sum(1 for item in all_incidents if item.status == IncidentStatus.OPEN)
    in_progress_count = sum(
        1 for item in all_incidents if item.status == IncidentStatus.IN_PROGRESS
    )
    resolved_count = sum(
        1 for item in all_incidents if item.status == IncidentStatus.RESOLVED
    )

    filtered = [
        item
        for item in all_incidents
        if (incident_status is None or item.status == incident_status)
        and (severity is None or item.severity == severity)
    ]
    hydrated = await _hydrate_incidents(db, ctx.organization_id, filtered)

    return IncidentsOverviewResponse(
        organization_slug=ctx.organization_slug,
        organization_name=ctx.organization_name,
        active_role=ctx.role,
        open_count=open_count,
        in_progress_count=in_progress_count,
        resolved_count=resolved_count,
        incidents=hydrated,
    )


async def create_incident(
    db: AsyncSession,
    ctx: TenantContext,
    payload: IncidentCreatePayload,
) -> OperationalIncidentRead:
    if ctx.role not in REPORT_INCIDENT_ROLES:
        raise IncidentRuleError(
            status.HTTP_403_FORBIDDEN,
            f"El rol '{ctx.role.value}' no puede reportar incidencias operativas.",
        )

    expedition = await _get_org_expedition_or_404(
        db,
        ctx.organization_id,
        payload.expedition_id,
    )
    validate_incident_reportable(expedition.status)

    incident = OperationalIncident(
        id=uuid.uuid4(),
        organization_id=ctx.organization_id,
        expedition_id=expedition.id,
        incident_type=payload.incident_type,
        severity=payload.severity,
        status=IncidentStatus.OPEN,
        title=payload.title,
        description=payload.description,
        reported_by_role=ctx.role.value,
        original_vehicle_id=expedition.vehicle_id,
        original_driver_id=expedition.driver_id,
    )

    if (
        payload.mark_expedition_as_incident
        and expedition.status != ExpeditionStatus.INCIDENT
    ):
        expedition.status = ExpeditionStatus.INCIDENT
        expedition.version += 1

    db.add(incident)
    db.add(
        AuditLog(
            organization_id=ctx.organization_id,
            actor_role=ctx.role.value,
            action="incident.reported",
            entity_type=ENTITY_TYPE_INCIDENT,
            entity_id=str(incident.id),
            request_id=get_current_request_id(),
            changes={
                "expedition_id": str(expedition.id),
                "service_code": expedition.service_code,
                "incident_type": incident.incident_type.value,
                "severity": incident.severity.value,
                "title": incident.title,
            },
        )
    )

    await db.commit()
    await db.refresh(incident)

    tenant_event_broker.publish(
        TenantEvent(
            event_type="incident.updated",
            organization_id=ctx.organization_id,
            entity_id=str(incident.id),
            service_code=expedition.service_code,
        )
    )

    log_structured_event(
        logger,
        logging.INFO,
        "operational_incident_reported",
        organization_slug=ctx.organization_slug,
        actor_role=ctx.role.value,
        service_code=expedition.service_code,
        incident_type=incident.incident_type.value,
        severity=incident.severity.value,
    )

    hydrated = await _hydrate_incidents(db, ctx.organization_id, [incident])
    return hydrated[0]


async def get_relief_candidates(
    db: AsyncSession,
    ctx: TenantContext,
    incident_id: uuid.UUID,
) -> ReliefCandidatesResponse:
    incident = await _get_org_incident_or_404(db, ctx.organization_id, incident_id)
    expedition = await _get_org_expedition_or_404(
        db,
        ctx.organization_id,
        incident.expedition_id,
    )

    line_res = await db.execute(
        select(RegularLine).where(
            RegularLine.id == expedition.line_id,
            RegularLine.organization_id == ctx.organization_id,
        )
    )
    line = line_res.scalar_one_or_none()
    target_depot = line.default_depot if line is not None else "Cochera Central"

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

    vehicles = list(vehicles_res.scalars().all())
    drivers = list(drivers_res.scalars().all())
    vehicles_by_id = {v.id: v for v in vehicles}
    drivers_by_id = {d.id: d for d in drivers}

    overlapping_slots = await _load_overlapping_slots(
        db,
        ctx.organization_id,
        expedition,
    )

    month_start, next_month_start = _get_month_bounds(expedition.service_date)
    month_exp_res = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.organization_id == ctx.organization_id,
            DailyExpedition.planned_start >= month_start,
            DailyExpedition.planned_start < next_month_start,
            DailyExpedition.status != ExpeditionStatus.CANCELLED,
        )
    )
    monthly_slots = [_to_expedition_slot(item) for item in month_exp_res.scalars()]

    target_slot = _to_expedition_slot(expedition)
    vehicle_pool = [
        ReliefVehiclePoolItem(
            id=v.id,
            organization_id=v.organization_id,
            fleet_code=v.fleet_code,
            depot_name=v.depot_name,
            capacity=v.capacity,
            status=v.status,
        )
        for v in vehicles
    ]
    ranked_vehicles = rank_relief_vehicles(
        organization_id=ctx.organization_id,
        target_slot=target_slot,
        existing_slots=overlapping_slots,
        vehicles=vehicle_pool,
        target_depot=target_depot,
        exclude_vehicle_id=expedition.vehicle_id or incident.original_vehicle_id,
    )

    driver_pool: list[ReliefDriverPoolItem] = []
    for driver in drivers:
        monthly_minutes, _ = calculate_monthly_hours(
            monthly_slots,
            driver.id,
            expedition.service_date.year,
            expedition.service_date.month,
        )
        driver_pool.append(
            ReliefDriverPoolItem(
                id=driver.id,
                organization_id=driver.organization_id,
                employee_code=driver.employee_code,
                full_name=driver.full_name,
                status=driver.status,
                monthly_minutes=monthly_minutes,
            )
        )

    ranked_drivers = rank_relief_drivers(
        organization_id=ctx.organization_id,
        target_slot=target_slot,
        existing_slots=overlapping_slots,
        drivers=driver_pool,
        exclude_driver_id=expedition.driver_id or incident.original_driver_id,
    )

    return ReliefCandidatesResponse(
        incident_id=incident.id,
        expedition_id=expedition.id,
        service_code=expedition.service_code,
        target_depot=target_depot,
        vehicles=[
            VehicleReliefCandidateRead(
                vehicle=VehicleRead.model_validate(vehicles_by_id[item.vehicle_id]),
                same_depot=item.same_depot,
                is_reserve=item.is_reserve,
                priority_score=item.priority_score,
                reason=item.reason,
            )
            for item in ranked_vehicles
        ],
        drivers=[
            DriverReliefCandidateRead(
                driver=DriverRead.model_validate(drivers_by_id[item.driver_id]),
                is_available=item.is_available,
                monthly_minutes=item.monthly_minutes,
                priority_score=item.priority_score,
                reason=item.reason,
            )
            for item in ranked_drivers
        ],
    )


async def _apply_original_resource_status_updates(
    db: AsyncSession,
    organization_id: uuid.UUID,
    original_vehicle_id: uuid.UUID | None,
    original_driver_id: uuid.UUID | None,
    mark_vehicle_maintenance: bool,
    mark_driver_on_leave: bool,
) -> None:
    if mark_vehicle_maintenance and original_vehicle_id is not None:
        orig_v_res = await db.execute(
            select(Vehicle).where(
                Vehicle.id == original_vehicle_id,
                Vehicle.organization_id == organization_id,
            )
        )
        orig_vehicle = orig_v_res.scalar_one_or_none()
        if orig_vehicle is not None:
            orig_vehicle.status = VehicleStatus.MAINTENANCE

    if mark_driver_on_leave and original_driver_id is not None:
        orig_d_res = await db.execute(
            select(Driver).where(
                Driver.id == original_driver_id,
                Driver.organization_id == organization_id,
            )
        )
        orig_driver = orig_d_res.scalar_one_or_none()
        if orig_driver is not None:
            orig_driver.status = DriverStatus.ON_LEAVE


async def resolve_incident(
    db: AsyncSession,
    ctx: TenantContext,
    incident_id: uuid.UUID,
    payload: IncidentResolvePayload,
) -> OperationalIncidentRead:
    incident = await _get_org_incident_or_404(db, ctx.organization_id, incident_id)
    _assert_incident_version(incident, payload.expected_version)
    validate_incident_transition(incident.status, payload.status)

    expedition = await _get_org_expedition_or_404(
        db,
        ctx.organization_id,
        incident.expedition_id,
    )
    previous_state = _snapshot_incident_state(incident, expedition)

    original_vehicle_id = incident.original_vehicle_id or expedition.vehicle_id
    original_driver_id = incident.original_driver_id or expedition.driver_id

    repl_vehicle_model, repl_vehicle_candidate = await _load_vehicle_for_relief(
        db,
        payload.replacement_vehicle_id,
    )
    repl_driver_model, repl_driver_candidate = await _load_driver_for_relief(
        db,
        payload.replacement_driver_id,
    )
    overlapping_slots = await _load_overlapping_slots(
        db,
        ctx.organization_id,
        expedition,
    )

    validate_hot_swap_resolution(
        organization_id=ctx.organization_id,
        target_slot=_to_expedition_slot(expedition),
        existing_slots=overlapping_slots,
        replacement_vehicle=repl_vehicle_candidate,
        replacement_driver=repl_driver_candidate,
        original_vehicle_id=original_vehicle_id,
        original_driver_id=original_driver_id,
        mark_original_vehicle_maintenance=payload.mark_original_vehicle_maintenance,
        mark_original_driver_on_leave=payload.mark_original_driver_on_leave,
    )

    next_vehicle_id = _compute_next_resource_id(
        expedition.vehicle_id,
        payload.replacement_vehicle_id,
        original_vehicle_id,
        payload.mark_original_vehicle_maintenance,
    )
    next_driver_id = _compute_next_resource_id(
        expedition.driver_id,
        payload.replacement_driver_id,
        original_driver_id,
        payload.mark_original_driver_on_leave,
    )
    next_expedition_status = resolve_post_incident_expedition_status(
        expedition.status,
        payload.status,
        has_vehicle=next_vehicle_id is not None,
        has_driver=next_driver_id is not None,
        requested_status=payload.restore_expedition_status,
    )

    await _apply_original_resource_status_updates(
        db,
        ctx.organization_id,
        original_vehicle_id,
        original_driver_id,
        payload.mark_original_vehicle_maintenance,
        payload.mark_original_driver_on_leave,
    )
    _activate_replacement_resources(
        repl_vehicle_model,
        repl_driver_model,
        next_expedition_status,
    )

    expedition.vehicle_id = next_vehicle_id
    expedition.driver_id = next_driver_id
    expedition.status = next_expedition_status
    expedition.version += 1

    _apply_incident_resolution_fields(incident, payload)

    audit_action = (
        "incident.resolved"
        if payload.status == IncidentStatus.RESOLVED
        else "incident.updated"
    )
    db.add(
        AuditLog(
            organization_id=ctx.organization_id,
            actor_role=ctx.role.value,
            action=audit_action,
            entity_type=ENTITY_TYPE_INCIDENT,
            entity_id=str(incident.id),
            request_id=get_current_request_id(),
            changes={
                "service_code": expedition.service_code,
                "mark_original_vehicle_maintenance": (
                    payload.mark_original_vehicle_maintenance
                ),
                "mark_original_driver_on_leave": payload.mark_original_driver_on_leave,
                "before": previous_state,
                "after": _snapshot_incident_state(incident, expedition),
            },
        )
    )

    await db.commit()
    await db.refresh(incident)

    tenant_event_broker.publish(
        TenantEvent(
            event_type="incident.updated",
            organization_id=ctx.organization_id,
            entity_id=str(incident.id),
            service_code=expedition.service_code,
        )
    )

    log_structured_event(
        logger,
        logging.INFO,
        "operational_incident_resolved",
        organization_slug=ctx.organization_slug,
        actor_role=ctx.role.value,
        service_code=expedition.service_code,
        incident_status=incident.status.value,
        incident_version=incident.version,
    )

    hydrated = await _hydrate_incidents(db, ctx.organization_id, [incident])
    return hydrated[0]