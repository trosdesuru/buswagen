import uuid
from collections.abc import Sequence
from dataclasses import dataclass

from app.models.dispatch import ExpeditionStatus
from app.models.fleet import DriverStatus, VehicleStatus
from app.models.incident import IncidentStatus
from app.services.dispatch_rules import (
    BLOCKED_DRIVER_REASONS,
    BLOCKED_VEHICLE_REASONS,
    INACTIVE_EXPEDITION_STATUSES,
    DispatchRuleError,
    DriverAssignmentCandidate,
    ExpeditionSlot,
    VehicleAssignmentCandidate,
    validate_expedition_assignment,
    windows_overlap,
)

HTTP_CONFLICT = 409

NON_REPORTABLE_EXPEDITION_STATUSES = frozenset(
    {ExpeditionStatus.COMPLETED, ExpeditionStatus.CANCELLED}
)

RESERVE_VEHICLE_SCORE = 100
ACTIVE_VEHICLE_SCORE = 60
SAME_DEPOT_BONUS = 40

AVAILABLE_DRIVER_SCORE = 100
ON_DUTY_DRIVER_SCORE = 60
MAX_LOAD_BALANCE_BONUS = 30
MINUTES_PER_LOAD_STEP = 300


class IncidentRuleError(ValueError):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


@dataclass(frozen=True, slots=True)
class ReliefVehiclePoolItem:
    id: uuid.UUID
    organization_id: uuid.UUID
    fleet_code: str
    depot_name: str
    capacity: int
    status: VehicleStatus


@dataclass(frozen=True, slots=True)
class RankedVehicleCandidate:
    vehicle_id: uuid.UUID
    fleet_code: str
    same_depot: bool
    is_reserve: bool
    priority_score: int
    reason: str


@dataclass(frozen=True, slots=True)
class ReliefDriverPoolItem:
    id: uuid.UUID
    organization_id: uuid.UUID
    employee_code: str
    full_name: str
    status: DriverStatus
    monthly_minutes: int


@dataclass(frozen=True, slots=True)
class RankedDriverCandidate:
    driver_id: uuid.UUID
    employee_code: str
    is_available: bool
    monthly_minutes: int
    priority_score: int
    reason: str


def validate_incident_reportable(expedition_status: ExpeditionStatus) -> None:
    if expedition_status in NON_REPORTABLE_EXPEDITION_STATUSES:
        raise IncidentRuleError(
            HTTP_CONFLICT,
            (
                f"No se puede abrir una incidencia operativa sobre una expedición "
                f"en estado '{expedition_status.value}'."
            ),
        )


def validate_incident_transition(
    current_status: IncidentStatus,
    next_status: IncidentStatus,
) -> None:
    if current_status == IncidentStatus.RESOLVED:
        raise IncidentRuleError(
            HTTP_CONFLICT,
            "La incidencia ya está resuelta y no admite nuevas modificaciones.",
        )
    if next_status == IncidentStatus.OPEN:
        raise IncidentRuleError(
            HTTP_CONFLICT,
            "No se puede revertir una incidencia al estado 'open'.",
        )


def _has_overlapping_assignment(
    target_slot: ExpeditionSlot,
    existing_slots: Sequence[ExpeditionSlot],
    *,
    vehicle_id: uuid.UUID | None = None,
    driver_id: uuid.UUID | None = None,
) -> bool:
    for slot in existing_slots:
        if slot.expedition_id == target_slot.expedition_id:
            continue
        if slot.status in INACTIVE_EXPEDITION_STATUSES:
            continue
        matches_vehicle = vehicle_id is not None and slot.vehicle_id == vehicle_id
        matches_driver = driver_id is not None and slot.driver_id == driver_id
        if not (matches_vehicle or matches_driver):
            continue
        if windows_overlap(
            target_slot.planned_start,
            target_slot.planned_end,
            slot.planned_start,
            slot.planned_end,
        ):
            return True
    return False


def _describe_vehicle_candidate(is_reserve: bool, same_depot: bool) -> str:
    if is_reserve and same_depot:
        return "Unidad de reserva en la misma cochera sin solapes"
    if is_reserve:
        return "Unidad de reserva libre en otra cochera"
    if same_depot:
        return "Vehículo operativo libre en la misma cochera"
    return "Vehículo operativo libre en este tramo horario"


def rank_relief_vehicles(
    organization_id: uuid.UUID,
    target_slot: ExpeditionSlot,
    existing_slots: Sequence[ExpeditionSlot],
    vehicles: Sequence[ReliefVehiclePoolItem],
    target_depot: str,
    exclude_vehicle_id: uuid.UUID | None = None,
) -> list[RankedVehicleCandidate]:
    normalized_depot = target_depot.strip().lower()
    ranked: list[tuple[tuple[int, int, str], RankedVehicleCandidate]] = []

    for vehicle in vehicles:
        if vehicle.organization_id != organization_id:
            continue
        if exclude_vehicle_id is not None and vehicle.id == exclude_vehicle_id:
            continue
        if vehicle.status in BLOCKED_VEHICLE_REASONS:
            continue
        if _has_overlapping_assignment(
            target_slot,
            existing_slots,
            vehicle_id=vehicle.id,
        ):
            continue

        is_reserve = vehicle.status == VehicleStatus.RESERVE
        same_depot = vehicle.depot_name.strip().lower() == normalized_depot
        score = (
            RESERVE_VEHICLE_SCORE if is_reserve else ACTIVE_VEHICLE_SCORE
        ) + (SAME_DEPOT_BONUS if same_depot else 0)

        candidate = RankedVehicleCandidate(
            vehicle_id=vehicle.id,
            fleet_code=vehicle.fleet_code,
            same_depot=same_depot,
            is_reserve=is_reserve,
            priority_score=score,
            reason=_describe_vehicle_candidate(is_reserve, same_depot),
        )
        sort_key = (-score, -vehicle.capacity, vehicle.fleet_code)
        ranked.append((sort_key, candidate))

    ranked.sort(key=lambda entry: entry[0])
    return [item for _, item in ranked]


def rank_relief_drivers(
    organization_id: uuid.UUID,
    target_slot: ExpeditionSlot,
    existing_slots: Sequence[ExpeditionSlot],
    drivers: Sequence[ReliefDriverPoolItem],
    exclude_driver_id: uuid.UUID | None = None,
) -> list[RankedDriverCandidate]:
    ranked: list[tuple[tuple[int, int, str], RankedDriverCandidate]] = []

    for driver in drivers:
        if driver.organization_id != organization_id:
            continue
        if exclude_driver_id is not None and driver.id == exclude_driver_id:
            continue
        if driver.status in BLOCKED_DRIVER_REASONS:
            continue
        if _has_overlapping_assignment(
            target_slot,
            existing_slots,
            driver_id=driver.id,
        ):
            continue

        is_available = driver.status == DriverStatus.AVAILABLE
        safe_minutes = max(0, driver.monthly_minutes)
        load_bonus = max(
            0,
            MAX_LOAD_BALANCE_BONUS - (safe_minutes // MINUTES_PER_LOAD_STEP),
        )
        score = (
            AVAILABLE_DRIVER_SCORE if is_available else ON_DUTY_DRIVER_SCORE
        ) + load_bonus
        reason = (
            "Conductor disponible sin solapes (priorizado por menor carga mensual)"
            if is_available
            else "Conductor en servicio pero libre en este tramo horario"
        )

        candidate = RankedDriverCandidate(
            driver_id=driver.id,
            employee_code=driver.employee_code,
            is_available=is_available,
            monthly_minutes=safe_minutes,
            priority_score=score,
            reason=reason,
        )
        sort_key = (-score, safe_minutes, driver.employee_code)
        ranked.append((sort_key, candidate))

    ranked.sort(key=lambda entry: entry[0])
    return [item for _, item in ranked]


def validate_hot_swap_resolution(
    *,
    organization_id: uuid.UUID,
    target_slot: ExpeditionSlot,
    existing_slots: Sequence[ExpeditionSlot],
    replacement_vehicle: VehicleAssignmentCandidate | None,
    replacement_driver: DriverAssignmentCandidate | None,
    original_vehicle_id: uuid.UUID | None,
    original_driver_id: uuid.UUID | None,
    mark_original_vehicle_maintenance: bool,
    mark_original_driver_on_leave: bool,
) -> None:
    if (
        mark_original_vehicle_maintenance
        and replacement_vehicle is not None
        and original_vehicle_id is not None
        and replacement_vehicle.id == original_vehicle_id
    ):
        raise IncidentRuleError(
            HTTP_CONFLICT,
            (
                f"No puedes asignar como relevo el vehículo "
                f"{replacement_vehicle.fleet_code} si lo envías a taller."
            ),
        )

    if (
        mark_original_driver_on_leave
        and replacement_driver is not None
        and original_driver_id is not None
        and replacement_driver.id == original_driver_id
    ):
        raise IncidentRuleError(
            HTTP_CONFLICT,
            (
                f"No puedes asignar como relevo al conductor "
                f"{replacement_driver.employee_code} si lo pasas a baja o permiso."
            ),
        )

    try:
        validate_expedition_assignment(
            organization_id=organization_id,
            target=target_slot,
            existing_slots=existing_slots,
            vehicle=replacement_vehicle,
            driver=replacement_driver,
        )
    except DispatchRuleError as exc:
        raise IncidentRuleError(exc.status_code, exc.detail) from exc


def resolve_post_incident_expedition_status(
    current_status: ExpeditionStatus,
    next_incident_status: IncidentStatus,
    *,
    has_vehicle: bool,
    has_driver: bool,
    requested_status: ExpeditionStatus | None = None,
) -> ExpeditionStatus:
    if requested_status is not None:
        if (
            next_incident_status == IncidentStatus.RESOLVED
            and requested_status == ExpeditionStatus.INCIDENT
        ):
            raise IncidentRuleError(
                HTTP_CONFLICT,
                (
                    "Una incidencia resuelta no puede dejar la expedición "
                    "en estado 'incident'."
                ),
            )
        return requested_status

    if next_incident_status != IncidentStatus.RESOLVED:
        return ExpeditionStatus.INCIDENT

    if current_status == ExpeditionStatus.INCIDENT:
        return (
            ExpeditionStatus.IN_PROGRESS
            if (has_vehicle and has_driver)
            else ExpeditionStatus.UNASSIGNED
        )

    return current_status