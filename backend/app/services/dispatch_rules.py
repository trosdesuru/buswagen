import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta

from app.models.dispatch import ExpeditionStatus
from app.models.fleet import DriverStatus, VehicleStatus

HTTP_NOT_FOUND = 404
HTTP_CONFLICT = 409

MONTHLY_TARGET_HOURS = 160
MONTHLY_TARGET_MINUTES = MONTHLY_TARGET_HOURS * 60

BLOCKED_VEHICLE_REASONS: dict[VehicleStatus, str] = {
    VehicleStatus.MAINTENANCE: "está inmovilizado en taller",
    VehicleStatus.INACTIVE: "está dado de baja operativa",
}

BLOCKED_DRIVER_REASONS: dict[DriverStatus, str] = {
    DriverStatus.REST: "está en descanso reglamentario",
    DriverStatus.ON_LEAVE: "está de baja médica o permiso",
    DriverStatus.INACTIVE: "está inactivo en plantilla",
}

INACTIVE_EXPEDITION_STATUSES = frozenset({ExpeditionStatus.CANCELLED})


class DispatchRuleError(ValueError):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


@dataclass(frozen=True, slots=True)
class ExpeditionSlot:
    expedition_id: uuid.UUID
    service_code: str
    planned_start: datetime
    planned_end: datetime
    vehicle_id: uuid.UUID | None
    driver_id: uuid.UUID | None
    status: ExpeditionStatus


@dataclass(frozen=True, slots=True)
class VehicleAssignmentCandidate:
    id: uuid.UUID
    organization_id: uuid.UUID
    fleet_code: str
    status: VehicleStatus


@dataclass(frozen=True, slots=True)
class DriverAssignmentCandidate:
    id: uuid.UUID
    organization_id: uuid.UUID
    employee_code: str
    full_name: str
    status: DriverStatus


def parse_weekdays(weekdays_csv: str) -> frozenset[int]:
    days: set[int] = set()
    for token in weekdays_csv.split(","):
        cleaned = token.strip()
        if cleaned.isdigit():
            parsed = int(cleaned)
            if 1 <= parsed <= 7:
                days.add(parsed)
    return frozenset(days)


def template_applies_to_date(weekdays_csv: str, service_date: date) -> bool:
    return service_date.isoweekday() in parse_weekdays(weekdays_csv)


def build_planned_window(
    service_date: date,
    departure_time: time,
    arrival_time: time,
) -> tuple[datetime, datetime]:
    planned_start = datetime.combine(service_date, departure_time, tzinfo=UTC)
    end_date = (
        service_date + timedelta(days=1)
        if arrival_time <= departure_time
        else service_date
    )
    planned_end = datetime.combine(end_date, arrival_time, tzinfo=UTC)
    return planned_start, planned_end


def windows_overlap(
    start_a: datetime,
    end_a: datetime,
    start_b: datetime,
    end_b: datetime,
) -> bool:
    return start_a < end_b and end_a > start_b


def calculate_duration_minutes(
    planned_start: datetime,
    planned_end: datetime,
) -> int:
    delta_seconds = (planned_end - planned_start).total_seconds()
    return max(0, int(delta_seconds // 60))


def calculate_monthly_hours(
    expeditions: Sequence[ExpeditionSlot],
    driver_id: uuid.UUID,
    year: int,
    month: int,
    target_minutes: int = MONTHLY_TARGET_MINUTES,
) -> tuple[int, int]:
    total_minutes = 0
    for slot in expeditions:
        if slot.driver_id != driver_id:
            continue
        if slot.status in INACTIVE_EXPEDITION_STATUSES:
            continue
        if slot.planned_start.year != year or slot.planned_start.month != month:
            continue
        total_minutes += calculate_duration_minutes(
            slot.planned_start,
            slot.planned_end,
        )

    if target_minutes <= 0:
        return total_minutes, 0

    progress_percent = min(100, round((total_minutes / target_minutes) * 100))
    return total_minutes, progress_percent


def resolve_expedition_status(
    current_status: ExpeditionStatus,
    vehicle_id: uuid.UUID | None,
    driver_id: uuid.UUID | None,
    requested_status: ExpeditionStatus | None = None,
) -> ExpeditionStatus:
    if requested_status is not None:
        return requested_status

    has_assignment = vehicle_id is not None or driver_id is not None
    if current_status == ExpeditionStatus.UNASSIGNED and has_assignment:
        return ExpeditionStatus.SCHEDULED
    if current_status == ExpeditionStatus.SCHEDULED and not has_assignment:
        return ExpeditionStatus.UNASSIGNED
    return current_status


def _find_conflicting_slot(
    target: ExpeditionSlot,
    existing_slots: Sequence[ExpeditionSlot],
    *,
    vehicle_id: uuid.UUID | None = None,
    driver_id: uuid.UUID | None = None,
) -> ExpeditionSlot | None:
    for slot in existing_slots:
        if slot.expedition_id == target.expedition_id:
            continue
        if slot.status in INACTIVE_EXPEDITION_STATUSES:
            continue
        matches_vehicle = vehicle_id is not None and slot.vehicle_id == vehicle_id
        matches_driver = driver_id is not None and slot.driver_id == driver_id
        if not (matches_vehicle or matches_driver):
            continue
        if windows_overlap(
            target.planned_start,
            target.planned_end,
            slot.planned_start,
            slot.planned_end,
        ):
            return slot
    return None


def _validate_vehicle_assignment(
    organization_id: uuid.UUID,
    target: ExpeditionSlot,
    existing_slots: Sequence[ExpeditionSlot],
    vehicle: VehicleAssignmentCandidate,
) -> None:
    if vehicle.organization_id != organization_id:
        raise DispatchRuleError(
            HTTP_NOT_FOUND,
            "El vehículo seleccionado no pertenece a la organización activa.",
        )

    blocked_reason = BLOCKED_VEHICLE_REASONS.get(vehicle.status)
    if blocked_reason is not None:
        raise DispatchRuleError(
            HTTP_CONFLICT,
            f"El vehículo {vehicle.fleet_code} {blocked_reason}.",
        )

    conflict = _find_conflicting_slot(
        target,
        existing_slots,
        vehicle_id=vehicle.id,
    )
    if conflict is not None:
        raise DispatchRuleError(
            HTTP_CONFLICT,
            (
                f"El vehículo {vehicle.fleet_code} ya está asignado a la "
                f"expedición '{conflict.service_code}' en ese tramo horario."
            ),
        )


def _validate_driver_assignment(
    organization_id: uuid.UUID,
    target: ExpeditionSlot,
    existing_slots: Sequence[ExpeditionSlot],
    driver: DriverAssignmentCandidate,
) -> None:
    if driver.organization_id != organization_id:
        raise DispatchRuleError(
            HTTP_NOT_FOUND,
            "El conductor seleccionado no pertenece a la organización activa.",
        )

    blocked_reason = BLOCKED_DRIVER_REASONS.get(driver.status)
    if blocked_reason is not None:
        raise DispatchRuleError(
            HTTP_CONFLICT,
            (
                f"El conductor {driver.employee_code} ({driver.full_name}) "
                f"{blocked_reason}."
            ),
        )

    conflict = _find_conflicting_slot(
        target,
        existing_slots,
        driver_id=driver.id,
    )
    if conflict is not None:
        raise DispatchRuleError(
            HTTP_CONFLICT,
            (
                f"El conductor {driver.employee_code} ya está asignado a la "
                f"expedición '{conflict.service_code}' en ese tramo horario."
            ),
        )


def validate_expedition_assignment(
    organization_id: uuid.UUID,
    target: ExpeditionSlot,
    existing_slots: Sequence[ExpeditionSlot],
    vehicle: VehicleAssignmentCandidate | None,
    driver: DriverAssignmentCandidate | None,
) -> None:
    if vehicle is not None:
        _validate_vehicle_assignment(organization_id, target, existing_slots, vehicle)
    if driver is not None:
        _validate_driver_assignment(organization_id, target, existing_slots, driver)