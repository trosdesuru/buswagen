import uuid
from datetime import UTC, date, datetime, time

import pytest
from pydantic import ValidationError

from app.models.dispatch import ExpeditionStatus
from app.models.fleet import DriverStatus, VehicleStatus
from app.schemas.dispatch import LineScheduleTemplateCreate, RegularLineCreate
from app.services.dispatch_rules import (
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
    windows_overlap,
)


def _utc_dt(year: int, month: int, day: int, hour: int, minute: int = 0) -> datetime:
    return datetime(year, month, day, hour, minute, tzinfo=UTC)


def test_build_planned_window_daytime_and_overnight() -> None:
    service_day = date(2026, 12, 14)
    start, end = build_planned_window(service_day, time(6, 30), time(9, 5))
    assert start == _utc_dt(2026, 12, 14, 6, 30)
    assert end == _utc_dt(2026, 12, 14, 9, 5)
    assert calculate_duration_minutes(start, end) == 155

    night_start, night_end = build_planned_window(service_day, time(23, 15), time(1, 30))
    assert night_start == _utc_dt(2026, 12, 14, 23, 15)
    assert night_end == _utc_dt(2026, 12, 15, 1, 30)
    assert calculate_duration_minutes(night_start, night_end) == 135


def test_template_applies_to_date_checks_iso_weekday() -> None:
    monday = date(2026, 12, 14)
    sunday = date(2026, 12, 20)
    assert template_applies_to_date("1,2,3,4,5", monday) is True
    assert template_applies_to_date("1,2,3,4,5", sunday) is False
    assert template_applies_to_date("6,7", sunday) is True


def test_windows_overlap_detects_intersection_but_allows_adjacent_turns() -> None:
    assert windows_overlap(
        _utc_dt(2026, 12, 14, 8, 0),
        _utc_dt(2026, 12, 14, 10, 0),
        _utc_dt(2026, 12, 14, 9, 30),
        _utc_dt(2026, 12, 14, 11, 0),
    )
    assert not windows_overlap(
        _utc_dt(2026, 12, 14, 8, 0),
        _utc_dt(2026, 12, 14, 10, 0),
        _utc_dt(2026, 12, 14, 10, 0),
        _utc_dt(2026, 12, 14, 12, 0),
    )


def test_validate_assignment_rejects_maintenance_vehicle() -> None:
    org_id = uuid.uuid4()
    target = ExpeditionSlot(
        expedition_id=uuid.uuid4(),
        service_code="L04-M1",
        planned_start=_utc_dt(2026, 12, 14, 6, 30),
        planned_end=_utc_dt(2026, 12, 14, 9, 5),
        vehicle_id=None,
        driver_id=None,
        status=ExpeditionStatus.UNASSIGNED,
    )
    vehicle = VehicleAssignmentCandidate(
        id=uuid.uuid4(),
        organization_id=org_id,
        fleet_code="BUS-102",
        status=VehicleStatus.MAINTENANCE,
    )

    with pytest.raises(DispatchRuleError) as exc_info:
        validate_expedition_assignment(org_id, target, [], vehicle, None)

    assert exc_info.value.status_code == 409
    assert "taller" in exc_info.value.detail


def test_validate_assignment_rejects_resting_driver() -> None:
    org_id = uuid.uuid4()
    target = ExpeditionSlot(
        expedition_id=uuid.uuid4(),
        service_code="L12-T1",
        planned_start=_utc_dt(2026, 12, 14, 16, 0),
        planned_end=_utc_dt(2026, 12, 14, 19, 30),
        vehicle_id=None,
        driver_id=None,
        status=ExpeditionStatus.UNASSIGNED,
    )
    driver = DriverAssignmentCandidate(
        id=uuid.uuid4(),
        organization_id=org_id,
        employee_code="COND-005",
        full_name="Jordi Puig",
        status=DriverStatus.REST,
    )

    with pytest.raises(DispatchRuleError) as exc_info:
        validate_expedition_assignment(org_id, target, [], None, driver)

    assert exc_info.value.status_code == 409
    assert "descanso" in exc_info.value.detail


def test_validate_assignment_enforces_multi_tenant_isolation() -> None:
    org_a = uuid.uuid4()
    org_b = uuid.uuid4()
    target = ExpeditionSlot(
        expedition_id=uuid.uuid4(),
        service_code="L04-M1",
        planned_start=_utc_dt(2026, 12, 14, 6, 30),
        planned_end=_utc_dt(2026, 12, 14, 9, 5),
        vehicle_id=None,
        driver_id=None,
        status=ExpeditionStatus.UNASSIGNED,
    )
    foreign_vehicle = VehicleAssignmentCandidate(
        id=uuid.uuid4(),
        organization_id=org_b,
        fleet_code="BUS-999",
        status=VehicleStatus.ACTIVE,
    )

    with pytest.raises(DispatchRuleError) as exc_info:
        validate_expedition_assignment(org_a, target, [], foreign_vehicle, None)

    assert exc_info.value.status_code == 404


def test_validate_assignment_detects_overlap_and_ignores_cancelled_or_self() -> None:
    org_id = uuid.uuid4()
    bus_id = uuid.uuid4()
    driver_id = uuid.uuid4()
    target_id = uuid.uuid4()

    target = ExpeditionSlot(
        expedition_id=target_id,
        service_code="L09-M1",
        planned_start=_utc_dt(2026, 12, 14, 8, 0),
        planned_end=_utc_dt(2026, 12, 14, 11, 0),
        vehicle_id=bus_id,
        driver_id=driver_id,
        status=ExpeditionStatus.SCHEDULED,
    )
    vehicle = VehicleAssignmentCandidate(
        id=bus_id,
        organization_id=org_id,
        fleet_code="BUS-101",
        status=VehicleStatus.ACTIVE,
    )
    driver = DriverAssignmentCandidate(
        id=driver_id,
        organization_id=org_id,
        employee_code="COND-001",
        full_name="Javier Navarro",
        status=DriverStatus.ON_DUTY,
    )

    cancelled_overlap = ExpeditionSlot(
        expedition_id=uuid.uuid4(),
        service_code="L04-CANC",
        planned_start=_utc_dt(2026, 12, 14, 8, 30),
        planned_end=_utc_dt(2026, 12, 14, 9, 30),
        vehicle_id=bus_id,
        driver_id=driver_id,
        status=ExpeditionStatus.CANCELLED,
    )
    validate_expedition_assignment(
        org_id,
        target,
        [target, cancelled_overlap],
        vehicle,
        driver,
    )

    active_overlap = ExpeditionSlot(
        expedition_id=uuid.uuid4(),
        service_code="L04-M1",
        planned_start=_utc_dt(2026, 12, 14, 10, 0),
        planned_end=_utc_dt(2026, 12, 14, 12, 0),
        vehicle_id=None,
        driver_id=driver_id,
        status=ExpeditionStatus.IN_PROGRESS,
    )
    with pytest.raises(DispatchRuleError) as exc_info:
        validate_expedition_assignment(
            org_id,
            target,
            [active_overlap],
            vehicle,
            driver,
        )

    assert exc_info.value.status_code == 409
    assert "L04-M1" in exc_info.value.detail


def test_calculate_monthly_hours_excludes_cancelled_and_other_months() -> None:
    driver_id = uuid.uuid4()
    other_driver_id = uuid.uuid4()
    slots = [
        ExpeditionSlot(
            expedition_id=uuid.uuid4(),
            service_code="L04-M1",
            planned_start=_utc_dt(2026, 12, 10, 6, 0),
            planned_end=_utc_dt(2026, 12, 10, 10, 0),
            vehicle_id=None,
            driver_id=driver_id,
            status=ExpeditionStatus.COMPLETED,
        ),
        ExpeditionSlot(
            expedition_id=uuid.uuid4(),
            service_code="L04-M2",
            planned_start=_utc_dt(2026, 12, 11, 6, 0),
            planned_end=_utc_dt(2026, 12, 11, 10, 0),
            vehicle_id=None,
            driver_id=driver_id,
            status=ExpeditionStatus.SCHEDULED,
        ),
        ExpeditionSlot(
            expedition_id=uuid.uuid4(),
            service_code="L04-CANC",
            planned_start=_utc_dt(2026, 12, 12, 6, 0),
            planned_end=_utc_dt(2026, 12, 12, 12, 0),
            vehicle_id=None,
            driver_id=driver_id,
            status=ExpeditionStatus.CANCELLED,
        ),
        ExpeditionSlot(
            expedition_id=uuid.uuid4(),
            service_code="L04-NOV",
            planned_start=_utc_dt(2026, 11, 28, 6, 0),
            planned_end=_utc_dt(2026, 11, 28, 12, 0),
            vehicle_id=None,
            driver_id=driver_id,
            status=ExpeditionStatus.COMPLETED,
        ),
        ExpeditionSlot(
            expedition_id=uuid.uuid4(),
            service_code="L09-OTHER",
            planned_start=_utc_dt(2026, 12, 12, 6, 0),
            planned_end=_utc_dt(2026, 12, 12, 14, 0),
            vehicle_id=None,
            driver_id=other_driver_id,
            status=ExpeditionStatus.COMPLETED,
        ),
    ]

    total_minutes, percent = calculate_monthly_hours(slots, driver_id, 2026, 12)
    assert total_minutes == 480
    assert percent == 5


def test_resolve_expedition_status_transitions() -> None:
    bus_id = uuid.uuid4()
    assert (
        resolve_expedition_status(ExpeditionStatus.UNASSIGNED, bus_id, None)
        == ExpeditionStatus.SCHEDULED
    )
    assert (
        resolve_expedition_status(ExpeditionStatus.SCHEDULED, None, None)
        == ExpeditionStatus.UNASSIGNED
    )
    assert (
        resolve_expedition_status(
            ExpeditionStatus.SCHEDULED,
            bus_id,
            None,
            ExpeditionStatus.INCIDENT,
        )
        == ExpeditionStatus.INCIDENT
    )


def test_dispatch_schemas_normalize_and_validate_inputs() -> None:
    line = RegularLineCreate(
        line_code=" l-04 ",
        name="  Zona Franca – Estación Norte ",
        origin=" Zona Franca ",
        destination=" Estación Norte ",
    )
    assert line.line_code == "L-04"
    assert line.name == "Zona Franca – Estación Norte"

    template = LineScheduleTemplateCreate(
        service_code=" l04-m1 ",
        departure_time=time(6, 30),
        arrival_time=time(9, 5),
        weekdays="5, 1, 3, 1",
    )
    assert template.service_code == "L04-M1"
    assert template.weekdays == "1,3,5"

    with pytest.raises(ValidationError):
        LineScheduleTemplateCreate(
            service_code="L04-ERR",
            departure_time=time(8, 0),
            arrival_time=time(8, 0),
        )

    with pytest.raises(ValidationError):
        LineScheduleTemplateCreate(
            service_code="L04-DAY",
            departure_time=time(8, 0),
            arrival_time=time(9, 0),
            weekdays="1,8",
        )