import csv
import io
import logging
import uuid
from collections.abc import Sequence
from datetime import UTC, date, datetime, time, timedelta

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import TenantContext
from app.core.logging import get_current_request_id, log_structured_event
from app.models.audit import AuditLog
from app.models.dispatch import DailyExpedition, ExpeditionStatus, RegularLine
from app.models.fleet import Driver, Vehicle
from app.models.timesheet import DriverTimesheetEntry, TimesheetStatus
from app.schemas.dispatch import DailyExpeditionRead, RegularLineRead
from app.schemas.fleet import DriverRead, VehicleRead
from app.schemas.timesheet import (
    DriverTimesheetEntryRead,
    TimesheetsOverviewResponse,
    TimesheetUpsertPayload,
    TimesheetValidatePayload,
)
from app.services.dispatch_rules import calculate_duration_minutes

logger = logging.getLogger("buswagen.timesheets")

ENTITY_TYPE_TIMESHEET = "driver_timesheet_entry"
EXPEDITION_NOT_FOUND_DETAIL = "Expedición no encontrada en la organización activa."
ENTRY_NOT_FOUND_DETAIL = "Parte horario no encontrado en la organización activa."

CSV_HEADERS: tuple[str, ...] = (
    "Fecha",
    "Servicio",
    "Linea",
    "Codigo_Conductor",
    "Conductor",
    "Vehiculo",
    "Salida_Planificada",
    "Llegada_Planificada",
    "Salida_Real",
    "Llegada_Real",
    "Minutos_Planificados",
    "Minutos_Reales",
    "Exceso_Minutos",
    "Nocturnidad_Minutos",
    "Dietas",
    "Estado",
    "Validado_Por",
    "Notas",
)


class TimesheetRuleError(ValueError):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def calculate_overtime_minutes(planned_minutes: int, actual_minutes: int) -> int:
    return max(0, actual_minutes - max(0, planned_minutes))


def calculate_night_minutes(actual_start: datetime, actual_end: datetime) -> int:
    start_utc = _ensure_utc(actual_start)
    end_utc = _ensure_utc(actual_end)
    if end_utc <= start_utc:
        return 0

    total_night = 0
    cursor_day = start_utc.date() - timedelta(days=1)
    last_day = end_utc.date()

    while cursor_day <= last_day:
        window_start = datetime.combine(cursor_day, time(22, 0), tzinfo=UTC)
        window_end = datetime.combine(
            cursor_day + timedelta(days=1),
            time(6, 0),
            tzinfo=UTC,
        )
        overlap_start = max(start_utc, window_start)
        overlap_end = min(end_utc, window_end)
        if overlap_end > overlap_start:
            total_night += int((overlap_end - overlap_start).total_seconds() // 60)
        cursor_day += timedelta(days=1)

    return total_night


def _snapshot_entry(entry: DriverTimesheetEntry) -> dict[str, object]:
    return {
        "status": entry.status.value,
        "actual_start": _ensure_utc(entry.actual_start).isoformat(),
        "actual_end": _ensure_utc(entry.actual_end).isoformat(),
        "actual_minutes": entry.actual_minutes,
        "overtime_minutes": entry.overtime_minutes,
        "night_minutes": entry.night_minutes,
        "allowance_count": entry.allowance_count,
        "notes": entry.notes,
        "version": entry.version,
    }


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


async def _load_related_maps(
    db: AsyncSession,
    organization_id: uuid.UUID,
    expeditions: Sequence[DailyExpedition],
    extra_driver_ids: Sequence[uuid.UUID] = (),
) -> tuple[
    dict[uuid.UUID, RegularLine],
    dict[uuid.UUID, Vehicle],
    dict[uuid.UUID, Driver],
]:
    line_ids = {exp.line_id for exp in expeditions}
    vehicle_ids = {exp.vehicle_id for exp in expeditions if exp.vehicle_id is not None}
    driver_ids = {
        exp.driver_id for exp in expeditions if exp.driver_id is not None
    } | set(extra_driver_ids)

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
        vehicles_by_id = {veh.id: veh for veh in vehicles_res.scalars().all()}

    drivers_by_id: dict[uuid.UUID, Driver] = {}
    if driver_ids:
        drivers_res = await db.execute(
            select(Driver).where(
                Driver.organization_id == organization_id,
                Driver.id.in_(driver_ids),
            )
        )
        drivers_by_id = {drv.id: drv for drv in drivers_res.scalars().all()}

    return lines_by_id, vehicles_by_id, drivers_by_id


async def _hydrate_entries(
    db: AsyncSession,
    organization_id: uuid.UUID,
    entries: Sequence[DriverTimesheetEntry],
) -> list[DriverTimesheetEntryRead]:
    if not entries:
        return []

    expedition_ids = {entry.expedition_id for entry in entries}
    exp_res = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.organization_id == organization_id,
            DailyExpedition.id.in_(expedition_ids),
        )
    )
    expeditions_by_id = {exp.id: exp for exp in exp_res.scalars().all()}

    lines_by_id, vehicles_by_id, drivers_by_id = await _load_related_maps(
        db,
        organization_id,
        list(expeditions_by_id.values()),
        [entry.driver_id for entry in entries],
    )

    hydrated: list[DriverTimesheetEntryRead] = []
    for entry in entries:
        expedition = expeditions_by_id.get(entry.expedition_id)
        driver = drivers_by_id.get(entry.driver_id)
        if expedition is None or driver is None:
            continue
        line = lines_by_id.get(expedition.line_id)
        if line is None:
            continue
        vehicle = (
            vehicles_by_id.get(expedition.vehicle_id)
            if expedition.vehicle_id is not None
            else None
        )
        hydrated.append(
            DriverTimesheetEntryRead(
                id=entry.id,
                organization_id=entry.organization_id,
                expedition_id=entry.expedition_id,
                driver_id=entry.driver_id,
                service_date=entry.service_date,
                service_code=expedition.service_code,
                line_code=line.line_code,
                line_name=line.name,
                driver_code=driver.employee_code,
                driver_name=driver.full_name,
                vehicle_code=vehicle.fleet_code if vehicle is not None else None,
                planned_start=expedition.planned_start,
                planned_end=expedition.planned_end,
                planned_minutes=entry.planned_minutes,
                actual_start=entry.actual_start,
                actual_end=entry.actual_end,
                actual_minutes=entry.actual_minutes,
                overtime_minutes=entry.overtime_minutes,
                night_minutes=entry.night_minutes,
                allowance_count=entry.allowance_count,
                status=entry.status,
                notes=entry.notes,
                validated_by_role=entry.validated_by_role,
                validated_at=entry.validated_at,
                version=entry.version,
                created_at=entry.created_at,
                updated_at=entry.updated_at,
            )
        )

    return hydrated


async def get_timesheets_overview(
    db: AsyncSession,
    ctx: TenantContext,
    service_date: date | None = None,
) -> TimesheetsOverviewResponse:
    target_date = service_date or datetime.now(UTC).date()

    entries_res = await db.execute(
        select(DriverTimesheetEntry)
        .where(
            DriverTimesheetEntry.organization_id == ctx.organization_id,
            DriverTimesheetEntry.service_date == target_date,
        )
        .order_by(DriverTimesheetEntry.actual_start.asc())
    )
    entries = list(entries_res.scalars().all())
    hydrated_entries = await _hydrate_entries(db, ctx.organization_id, entries)
    recorded_expedition_ids = {entry.expedition_id for entry in entries}

    exps_res = await db.execute(
        select(DailyExpedition)
        .where(
            DailyExpedition.organization_id == ctx.organization_id,
            DailyExpedition.service_date == target_date,
            DailyExpedition.status != ExpeditionStatus.CANCELLED,
            DailyExpedition.driver_id.is_not(None),
        )
        .order_by(
            DailyExpedition.planned_start.asc(),
            DailyExpedition.service_code.asc(),
        )
    )
    candidate_exps = [
        exp
        for exp in exps_res.scalars().all()
        if exp.id not in recorded_expedition_ids
    ]

    lines_by_id, vehicles_by_id, drivers_by_id = await _load_related_maps(
        db,
        ctx.organization_id,
        candidate_exps,
    )
    unrecorded: list[DailyExpeditionRead] = []
    for exp in candidate_exps:
        line = lines_by_id.get(exp.line_id)
        if line is None:
            continue
        vehicle = (
            vehicles_by_id.get(exp.vehicle_id)
            if exp.vehicle_id is not None
            else None
        )
        driver = (
            drivers_by_id.get(exp.driver_id) if exp.driver_id is not None else None
        )
        unrecorded.append(_build_expedition_read(exp, line, vehicle, driver))

    return TimesheetsOverviewResponse(
        organization_slug=ctx.organization_slug,
        organization_name=ctx.organization_name,
        active_role=ctx.role,
        service_date=target_date,
        entries_count=len(hydrated_entries),
        validated_count=sum(
            1
            for item in hydrated_entries
            if item.status == TimesheetStatus.VALIDATED
        ),
        pending_expeditions_count=len(unrecorded),
        total_overtime_minutes=sum(
            item.overtime_minutes for item in hydrated_entries
        ),
        total_night_minutes=sum(item.night_minutes for item in hydrated_entries),
        total_allowances=sum(item.allowance_count for item in hydrated_entries),
        entries=hydrated_entries,
        unrecorded_expeditions=unrecorded,
    )


async def upsert_timesheet_entry(
    db: AsyncSession,
    ctx: TenantContext,
    payload: TimesheetUpsertPayload,
) -> DriverTimesheetEntryRead:
    exp_res = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.id == payload.expedition_id,
            DailyExpedition.organization_id == ctx.organization_id,
        )
    )
    expedition = exp_res.scalar_one_or_none()
    if expedition is None:
        raise TimesheetRuleError(
            status.HTTP_404_NOT_FOUND,
            EXPEDITION_NOT_FOUND_DETAIL,
        )
    if expedition.status == ExpeditionStatus.CANCELLED:
        raise TimesheetRuleError(
            status.HTTP_409_CONFLICT,
            f"La expedición '{expedition.service_code}' está cancelada y no admite picaje.",
        )
    if expedition.driver_id is None:
        raise TimesheetRuleError(
            status.HTTP_409_CONFLICT,
            (
                f"La expedición '{expedition.service_code}' no tiene conductor "
                "asignado para registrar horas."
            ),
        )

    existing_res = await db.execute(
        select(DriverTimesheetEntry).where(
            DriverTimesheetEntry.organization_id == ctx.organization_id,
            DriverTimesheetEntry.expedition_id == expedition.id,
        )
    )
    entry = existing_res.scalar_one_or_none()

    if entry is not None:
        if entry.status == TimesheetStatus.VALIDATED:
            raise TimesheetRuleError(
                status.HTTP_409_CONFLICT,
                (
                    f"El parte horario de '{expedition.service_code}' ya está "
                    "validado para RRHH y no admite edición."
                ),
            )
        if (
            payload.expected_version is not None
            and entry.version != payload.expected_version
        ):
            raise TimesheetRuleError(
                status.HTTP_409_CONFLICT,
                (
                    f"Conflicto de concurrencia en parte de '{expedition.service_code}': "
                    f"versión esperada {payload.expected_version}, actual {entry.version}."
                ),
            )

    actual_start_utc = _ensure_utc(payload.actual_start)
    actual_end_utc = _ensure_utc(payload.actual_end)
    planned_minutes = calculate_duration_minutes(
        expedition.planned_start,
        expedition.planned_end,
    )
    actual_minutes = calculate_duration_minutes(actual_start_utc, actual_end_utc)
    overtime_minutes = calculate_overtime_minutes(planned_minutes, actual_minutes)
    night_minutes = (
        payload.night_minutes
        if payload.night_minutes is not None
        else calculate_night_minutes(actual_start_utc, actual_end_utc)
    )

    before_state = _snapshot_entry(entry) if entry is not None else None
    now_utc = datetime.now(UTC)

    if entry is None:
        entry = DriverTimesheetEntry(
            id=uuid.uuid4(),
            organization_id=ctx.organization_id,
            expedition_id=expedition.id,
            driver_id=expedition.driver_id,
            service_date=expedition.service_date,
            planned_minutes=planned_minutes,
            actual_start=actual_start_utc,
            actual_end=actual_end_utc,
            actual_minutes=actual_minutes,
            overtime_minutes=overtime_minutes,
            night_minutes=night_minutes,
            allowance_count=payload.allowance_count,
            status=(
                TimesheetStatus.VALIDATED
                if payload.validate_immediately
                else TimesheetStatus.DRAFT
            ),
            notes=payload.notes,
            validated_by_role=(
                ctx.role.value if payload.validate_immediately else None
            ),
            validated_at=now_utc if payload.validate_immediately else None,
        )
        db.add(entry)
    else:
        entry.driver_id = expedition.driver_id
        entry.planned_minutes = planned_minutes
        entry.actual_start = actual_start_utc
        entry.actual_end = actual_end_utc
        entry.actual_minutes = actual_minutes
        entry.overtime_minutes = overtime_minutes
        entry.night_minutes = night_minutes
        entry.allowance_count = payload.allowance_count
        if "notes" in payload.model_fields_set:
            entry.notes = payload.notes
        if payload.validate_immediately:
            entry.status = TimesheetStatus.VALIDATED
            entry.validated_by_role = ctx.role.value
            entry.validated_at = now_utc
        entry.version += 1

    action_name = (
        "timesheet.validated"
        if entry.status == TimesheetStatus.VALIDATED
        else "timesheet.recorded"
    )
    db.add(
        AuditLog(
            organization_id=ctx.organization_id,
            actor_role=ctx.role.value,
            action=action_name,
            entity_type=ENTITY_TYPE_TIMESHEET,
            entity_id=str(entry.id),
            request_id=get_current_request_id(),
            changes={
                "service_code": expedition.service_code,
                "service_date": expedition.service_date.isoformat(),
                "before": before_state,
                "after": _snapshot_entry(entry),
            },
        )
    )

    await db.commit()
    await db.refresh(entry)

    log_structured_event(
        logger,
        logging.INFO,
        "driver_timesheet_upserted",
        organization_slug=ctx.organization_slug,
        actor_role=ctx.role.value,
        service_code=expedition.service_code,
        timesheet_status=entry.status.value,
        overtime_minutes=entry.overtime_minutes,
        night_minutes=entry.night_minutes,
    )

    hydrated = await _hydrate_entries(db, ctx.organization_id, [entry])
    return hydrated[0]


async def validate_timesheet_entry(
    db: AsyncSession,
    ctx: TenantContext,
    entry_id: uuid.UUID,
    payload: TimesheetValidatePayload,
) -> DriverTimesheetEntryRead:
    result = await db.execute(
        select(DriverTimesheetEntry).where(
            DriverTimesheetEntry.id == entry_id,
            DriverTimesheetEntry.organization_id == ctx.organization_id,
        )
    )
    entry = result.scalar_one_or_none()
    if entry is None:
        raise TimesheetRuleError(
            status.HTTP_404_NOT_FOUND,
            ENTRY_NOT_FOUND_DETAIL,
        )
    if entry.status == TimesheetStatus.VALIDATED:
        raise TimesheetRuleError(
            status.HTTP_409_CONFLICT,
            "Este parte horario ya estaba validado para nóminas.",
        )
    if (
        payload.expected_version is not None
        and entry.version != payload.expected_version
    ):
        raise TimesheetRuleError(
            status.HTTP_409_CONFLICT,
            (
                f"Conflicto de concurrencia al validar el parte: versión esperada "
                f"{payload.expected_version}, actual {entry.version}."
            ),
        )

    before_state = _snapshot_entry(entry)
    entry.status = TimesheetStatus.VALIDATED
    entry.validated_by_role = ctx.role.value
    entry.validated_at = datetime.now(UTC)
    if "notes" in payload.model_fields_set and payload.notes is not None:
        entry.notes = payload.notes
    entry.version += 1

    db.add(
        AuditLog(
            organization_id=ctx.organization_id,
            actor_role=ctx.role.value,
            action="timesheet.validated",
            entity_type=ENTITY_TYPE_TIMESHEET,
            entity_id=str(entry.id),
            request_id=get_current_request_id(),
            changes={
                "service_date": entry.service_date.isoformat(),
                "before": before_state,
                "after": _snapshot_entry(entry),
            },
        )
    )

    await db.commit()
    await db.refresh(entry)

    hydrated = await _hydrate_entries(db, ctx.organization_id, [entry])
    return hydrated[0]


async def export_timesheets_csv(
    db: AsyncSession,
    ctx: TenantContext,
    service_date: date | None = None,
    validated_only: bool = False,
) -> str:
    target_date = service_date or datetime.now(UTC).date()
    stmt = select(DriverTimesheetEntry).where(
        DriverTimesheetEntry.organization_id == ctx.organization_id,
        DriverTimesheetEntry.service_date == target_date,
    )
    if validated_only:
        stmt = stmt.where(
            DriverTimesheetEntry.status == TimesheetStatus.VALIDATED
        )
    stmt = stmt.order_by(
        DriverTimesheetEntry.driver_id.asc(),
        DriverTimesheetEntry.actual_start.asc(),
    )

    result = await db.execute(stmt)
    entries = list(result.scalars().all())
    hydrated = await _hydrate_entries(db, ctx.organization_id, entries)
    hydrated.sort(key=lambda item: (item.driver_code, item.actual_start))

    buffer = io.StringIO()
    buffer.write("\ufeff")
    writer = csv.writer(buffer, delimiter=";", lineterminator="\n")
    writer.writerow(CSV_HEADERS)

    for item in hydrated:
        writer.writerow(
            [
                item.service_date.isoformat(),
                item.service_code,
                item.line_code,
                item.driver_code,
                item.driver_name,
                item.vehicle_code or "",
                _ensure_utc(item.planned_start).strftime("%H:%M"),
                _ensure_utc(item.planned_end).strftime("%H:%M"),
                _ensure_utc(item.actual_start).strftime("%H:%M"),
                _ensure_utc(item.actual_end).strftime("%H:%M"),
                item.planned_minutes,
                item.actual_minutes,
                item.overtime_minutes,
                item.night_minutes,
                item.allowance_count,
                item.status.value,
                item.validated_by_role or "",
                item.notes or "",
            ]
        )

    return buffer.getvalue()