import uuid
from datetime import UTC, datetime

import pytest
from pydantic import ValidationError

from app.models.dispatch import ExpeditionStatus
from app.models.fleet import DriverStatus, VehicleStatus
from app.models.incident import IncidentSeverity, IncidentStatus, IncidentType
from app.schemas.incident import IncidentCreatePayload, IncidentResolvePayload
from app.services.dispatch_rules import (
    DriverAssignmentCandidate,
    ExpeditionSlot,
    VehicleAssignmentCandidate,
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

DEPOT_SUR = "Cocheras Sur"
DEPOT_ZONA_FRANCA = "Cochera Zona Franca"


def _utc_dt(hour: int, minute: int = 0) -> datetime:
    return datetime(2026, 12, 14, hour, minute, tzinfo=UTC)


def _target_slot(
    *,
    vehicle_id: uuid.UUID | None = None,
    driver_id: uuid.UUID | None = None,
) -> ExpeditionSlot:
    return ExpeditionSlot(
        expedition_id=uuid.uuid4(),
        service_code="L09-M1",
        planned_start=_utc_dt(7, 0),
        planned_end=_utc_dt(10, 30),
        vehicle_id=vehicle_id,
        driver_id=driver_id,
        status=ExpeditionStatus.INCIDENT,
    )


def test_incident_schemas_normalize_and_validate_inputs() -> None:
    created = IncidentCreatePayload(
        expedition_id=uuid.uuid4(),
        incident_type=IncidentType.BREAKDOWN,
        severity=IncidentSeverity.HIGH,
        title="  Avería en puerta central  ",
        description="   ",
    )
    assert created.title == "Avería en puerta central"
    assert created.description is None

    with pytest.raises(ValidationError):
        IncidentCreatePayload(
            expedition_id=uuid.uuid4(),
            incident_type=IncidentType.DELAY,
            title="   ok ",
        )

    resolved = IncidentResolvePayload(
        status=IncidentStatus.RESOLVED,
        resolution_notes="  Relevo completado en cabecera  ",
    )
    assert resolved.resolution_notes == "Relevo completado en cabecera"

    with pytest.raises(ValidationError):
        IncidentResolvePayload(status=IncidentStatus.OPEN)


def test_validate_incident_reportable_blocks_completed_and_cancelled() -> None:
    validate_incident_reportable(ExpeditionStatus.SCHEDULED)
    validate_incident_reportable(ExpeditionStatus.IN_PROGRESS)
    validate_incident_reportable(ExpeditionStatus.INCIDENT)

    for blocked in (ExpeditionStatus.COMPLETED, ExpeditionStatus.CANCELLED):
        with pytest.raises(IncidentRuleError) as exc_info:
            validate_incident_reportable(blocked)
        assert exc_info.value.status_code == 409


def test_validate_incident_transition_enforces_lifecycle() -> None:
    validate_incident_transition(IncidentStatus.OPEN, IncidentStatus.IN_PROGRESS)
    validate_incident_transition(IncidentStatus.OPEN, IncidentStatus.RESOLVED)
    validate_incident_transition(IncidentStatus.IN_PROGRESS, IncidentStatus.RESOLVED)

    with pytest.raises(IncidentRuleError) as resolved_err:
        validate_incident_transition(
            IncidentStatus.RESOLVED,
            IncidentStatus.IN_PROGRESS,
        )
    assert resolved_err.value.status_code == 409

    with pytest.raises(IncidentRuleError) as revert_err:
        validate_incident_transition(
            IncidentStatus.IN_PROGRESS,
            IncidentStatus.OPEN,
        )
    assert revert_err.value.status_code == 409


def test_rank_relief_vehicles_prioritizes_same_depot_reserve_and_excludes_conflicts() -> (
    None
):
    org_id = uuid.uuid4()
    other_org = uuid.uuid4()
    broken_bus_id = uuid.uuid4()
    busy_bus_id = uuid.uuid4()
    cancelled_bus_id = uuid.uuid4()

    target = _target_slot(vehicle_id=broken_bus_id)

    existing_slots = [
        target,
        ExpeditionSlot(
            expedition_id=uuid.uuid4(),
            service_code="L04-M1",
            planned_start=_utc_dt(8, 0),
            planned_end=_utc_dt(9, 30),
            vehicle_id=busy_bus_id,
            driver_id=None,
            status=ExpeditionStatus.IN_PROGRESS,
        ),
        ExpeditionSlot(
            expedition_id=uuid.uuid4(),
            service_code="L12-CANC",
            planned_start=_utc_dt(8, 0),
            planned_end=_utc_dt(9, 30),
            vehicle_id=cancelled_bus_id,
            driver_id=None,
            status=ExpeditionStatus.CANCELLED,
        ),
    ]

    pool = [
        ReliefVehiclePoolItem(
            id=broken_bus_id,
            organization_id=org_id,
            fleet_code="BUS-104",
            depot_name=DEPOT_SUR,
            capacity=57,
            status=VehicleStatus.ACTIVE,
        ),
        ReliefVehiclePoolItem(
            id=uuid.uuid4(),
            organization_id=org_id,
            fleet_code="BUS-102",
            depot_name=DEPOT_SUR,
            capacity=59,
            status=VehicleStatus.MAINTENANCE,
        ),
        ReliefVehiclePoolItem(
            id=busy_bus_id,
            organization_id=org_id,
            fleet_code="BUS-101",
            depot_name=DEPOT_SUR,
            capacity=55,
            status=VehicleStatus.ACTIVE,
        ),
        ReliefVehiclePoolItem(
            id=uuid.uuid4(),
            organization_id=other_org,
            fleet_code="BUS-999",
            depot_name=DEPOT_SUR,
            capacity=60,
            status=VehicleStatus.RESERVE,
        ),
        ReliefVehiclePoolItem(
            id=uuid.uuid4(),
            organization_id=org_id,
            fleet_code="BUS-106",
            depot_name=DEPOT_SUR,
            capacity=53,
            status=VehicleStatus.RESERVE,
        ),
        ReliefVehiclePoolItem(
            id=uuid.uuid4(),
            organization_id=org_id,
            fleet_code="BUS-103",
            depot_name=DEPOT_SUR,
            capacity=55,
            status=VehicleStatus.RESERVE,
        ),
        ReliefVehiclePoolItem(
            id=uuid.uuid4(),
            organization_id=org_id,
            fleet_code="BUS-108",
            depot_name=DEPOT_ZONA_FRANCA,
            capacity=55,
            status=VehicleStatus.RESERVE,
        ),
        ReliefVehiclePoolItem(
            id=cancelled_bus_id,
            organization_id=org_id,
            fleet_code="BUS-105",
            depot_name=DEPOT_SUR,
            capacity=61,
            status=VehicleStatus.ACTIVE,
        ),
    ]

    ranked = rank_relief_vehicles(
        organization_id=org_id,
        target_slot=target,
        existing_slots=existing_slots,
        vehicles=pool,
        target_depot=" cocheras sur ",
        exclude_vehicle_id=broken_bus_id,
    )

    assert [item.fleet_code for item in ranked] == [
        "BUS-103",
        "BUS-106",
        "BUS-105",
        "BUS-108",
    ]
    assert ranked[0].same_depot is True
    assert ranked[0].is_reserve is True
    assert ranked[0].priority_score == 140
    assert ranked[2].priority_score == 100
    assert ranked[2].same_depot is True
    assert ranked[3].priority_score == 100
    assert ranked[3].is_reserve is True

def test_rank_relief_drivers_prioritizes_available_with_lower_monthly_load() -> None:
    org_id = uuid.uuid4()
    absent_driver_id = uuid.uuid4()
    busy_driver_id = uuid.uuid4()
    target = _target_slot(driver_id=absent_driver_id)

    existing_slots = [
        ExpeditionSlot(
            expedition_id=uuid.uuid4(),
            service_code="L04-M1",
            planned_start=_utc_dt(6, 30),
            planned_end=_utc_dt(9, 5),
            vehicle_id=None,
            driver_id=busy_driver_id,
            status=ExpeditionStatus.IN_PROGRESS,
        )
    ]

    pool = [
        ReliefDriverPoolItem(
            id=absent_driver_id,
            organization_id=org_id,
            employee_code="COND-004",
            full_name="Elena Vidal",
            status=DriverStatus.ON_DUTY,
            monthly_minutes=600,
        ),
        ReliefDriverPoolItem(
            id=busy_driver_id,
            organization_id=org_id,
            employee_code="COND-001",
            full_name="Javier Navarro",
            status=DriverStatus.ON_DUTY,
            monthly_minutes=300,
        ),
        ReliefDriverPoolItem(
            id=uuid.uuid4(),
            organization_id=org_id,
            employee_code="COND-005",
            full_name="Jordi Puig",
            status=DriverStatus.REST,
            monthly_minutes=0,
        ),
        ReliefDriverPoolItem(
            id=uuid.uuid4(),
            organization_id=org_id,
            employee_code="COND-002",
            full_name="Marta Soler",
            status=DriverStatus.AVAILABLE,
            monthly_minutes=1200,
        ),
        ReliefDriverPoolItem(
            id=uuid.uuid4(),
            organization_id=org_id,
            employee_code="COND-003",
            full_name="Antonio Morales",
            status=DriverStatus.AVAILABLE,
            monthly_minutes=300,
        ),
        ReliefDriverPoolItem(
            id=uuid.uuid4(),
            organization_id=org_id,
            employee_code="COND-006",
            full_name="Carmen Delgado",
            status=DriverStatus.ON_DUTY,
            monthly_minutes=0,
        ),
    ]

    ranked = rank_relief_drivers(
        organization_id=org_id,
        target_slot=target,
        existing_slots=existing_slots,
        drivers=pool,
        exclude_driver_id=absent_driver_id,
    )

    assert [item.employee_code for item in ranked] == [
        "COND-003",
        "COND-002",
        "COND-006",
    ]
    assert ranked[0].is_available is True
    assert ranked[0].priority_score > ranked[1].priority_score
    assert ranked[2].is_available is False


def test_validate_hot_swap_resolution_blocks_inconsistent_or_conflicting_relief() -> (
    None
):
    org_id = uuid.uuid4()
    bus_id = uuid.uuid4()
    driver_id = uuid.uuid4()
    target = _target_slot(vehicle_id=bus_id, driver_id=driver_id)

    same_bus = VehicleAssignmentCandidate(
        id=bus_id,
        organization_id=org_id,
        fleet_code="BUS-104",
        status=VehicleStatus.ACTIVE,
    )
    same_driver = DriverAssignmentCandidate(
        id=driver_id,
        organization_id=org_id,
        employee_code="COND-004",
        full_name="Elena Vidal",
        status=DriverStatus.ON_DUTY,
    )

    with pytest.raises(IncidentRuleError) as bus_err:
        validate_hot_swap_resolution(
            organization_id=org_id,
            target_slot=target,
            existing_slots=[],
            replacement_vehicle=same_bus,
            replacement_driver=None,
            original_vehicle_id=bus_id,
            original_driver_id=driver_id,
            mark_original_vehicle_maintenance=True,
            mark_original_driver_on_leave=False,
        )
    assert bus_err.value.status_code == 409
    assert "taller" in bus_err.value.detail

    with pytest.raises(IncidentRuleError) as drv_err:
        validate_hot_swap_resolution(
            organization_id=org_id,
            target_slot=target,
            existing_slots=[],
            replacement_vehicle=None,
            replacement_driver=same_driver,
            original_vehicle_id=bus_id,
            original_driver_id=driver_id,
            mark_original_vehicle_maintenance=False,
            mark_original_driver_on_leave=True,
        )
    assert drv_err.value.status_code == 409
    assert "baja" in drv_err.value.detail

    maint_bus = VehicleAssignmentCandidate(
        id=uuid.uuid4(),
        organization_id=org_id,
        fleet_code="BUS-102",
        status=VehicleStatus.MAINTENANCE,
    )
    with pytest.raises(IncidentRuleError) as maint_err:
        validate_hot_swap_resolution(
            organization_id=org_id,
            target_slot=target,
            existing_slots=[],
            replacement_vehicle=maint_bus,
            replacement_driver=None,
            original_vehicle_id=bus_id,
            original_driver_id=driver_id,
            mark_original_vehicle_maintenance=True,
            mark_original_driver_on_leave=False,
        )
    assert maint_err.value.status_code == 409


def test_resolve_post_incident_expedition_status_transitions() -> None:
    assert (
        resolve_post_incident_expedition_status(
            ExpeditionStatus.INCIDENT,
            IncidentStatus.IN_PROGRESS,
            has_vehicle=True,
            has_driver=True,
        )
        == ExpeditionStatus.INCIDENT
    )
    assert (
        resolve_post_incident_expedition_status(
            ExpeditionStatus.INCIDENT,
            IncidentStatus.RESOLVED,
            has_vehicle=True,
            has_driver=True,
        )
        == ExpeditionStatus.IN_PROGRESS
    )
    assert (
        resolve_post_incident_expedition_status(
            ExpeditionStatus.INCIDENT,
            IncidentStatus.RESOLVED,
            has_vehicle=False,
            has_driver=True,
        )
        == ExpeditionStatus.UNASSIGNED
    )
    assert (
        resolve_post_incident_expedition_status(
            ExpeditionStatus.INCIDENT,
            IncidentStatus.RESOLVED,
            has_vehicle=True,
            has_driver=True,
            requested_status=ExpeditionStatus.SCHEDULED,
        )
        == ExpeditionStatus.SCHEDULED
    )

    with pytest.raises(IncidentRuleError) as exc_info:
        resolve_post_incident_expedition_status(
            ExpeditionStatus.INCIDENT,
            IncidentStatus.RESOLVED,
            has_vehicle=True,
            has_driver=True,
            requested_status=ExpeditionStatus.INCIDENT,
        )
    assert exc_info.value.status_code == 409