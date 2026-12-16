import asyncio
import csv
import io
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import settings
from app.main import app
from app.models.audit import AuditLog
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.models.organization import Organization
from app.services.timesheet_service import (
    calculate_night_minutes,
    calculate_overtime_minutes,
)

HEADER_ORG = "X-Org-Slug"
HEADER_ROLE = "X-User-Role"
HEADER_REQUEST_ID = "X-Request-ID"
DEMO_ORG_SLUG = "autocares-demo"
TIMESHEETS_URL = "/api/v1/timesheets"
OVERVIEW_URL = f"{TIMESHEETS_URL}/overview"
ENTRIES_URL = f"{TIMESHEETS_URL}/entries"
EXPORT_URL = f"{TIMESHEETS_URL}/export.csv"


async def _create_timesheet_tenant(slug: str) -> dict[str, str]:
    engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    suffix = slug[-4:].upper()
    try:
        async with session_factory() as session:
            org = Organization(
                name="RRHH Picaje Test S.L.",
                slug=slug,
                tax_id="B00000048",
                is_demo=True,
                is_active=True,
            )
            session.add(org)
            await session.flush()

            bus = Vehicle(
                organization_id=org.id,
                fleet_code="TBUS-48",
                plate_number=f"H-{suffix}-1",
                model_name="Mercedes Intouro RRHH",
                capacity=55,
                depot_name="Cochera Norte",
                status=VehicleStatus.ACTIVE,
            )
            driver = Driver(
                organization_id=org.id,
                employee_code="TCOND-48",
                full_name="Núria Picaje",
                license_number="D-9480001",
                phone="+34 600 480 001",
                status=DriverStatus.AVAILABLE,
            )
            session.add_all([bus, driver])
            await session.commit()

            return {
                "org_id": str(org.id),
                "org_slug": slug,
                "bus_id": str(bus.id),
                "driver_id": str(driver.id),
            }
    finally:
        await engine.dispose()


async def _delete_timesheet_tenant(slug: str) -> None:
    engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    try:
        async with session_factory() as session:
            result = await session.execute(
                select(Organization).where(Organization.slug == slug)
            )
            org = result.scalar_one_or_none()
            if org is not None:
                await session.delete(org)
                await session.commit()
    finally:
        await engine.dispose()


async def _fetch_timesheet_audit_logs(
    org_id: uuid.UUID,
    entry_id: str,
) -> list[AuditLog]:
    engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    try:
        async with session_factory() as session:
            result = await session.execute(
                select(AuditLog)
                .where(
                    AuditLog.organization_id == org_id,
                    AuditLog.entity_type == "driver_timesheet_entry",
                    AuditLog.entity_id == entry_id,
                )
                .order_by(AuditLog.created_at.asc())
            )
            return list(result.scalars().all())
    finally:
        await engine.dispose()


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def timesheet_tenant() -> Iterator[dict[str, str]]:
    slug = f"test-ts-{uuid.uuid4().hex[:8]}"
    data = asyncio.run(_create_timesheet_tenant(slug))
    try:
        yield data
    finally:
        asyncio.run(_delete_timesheet_tenant(slug))


def test_overtime_and_night_minutes_pure_calculations() -> None:
    assert calculate_overtime_minutes(180, 165) == 0
    assert calculate_overtime_minutes(180, 215) == 35

    day_start = datetime(2026, 12, 16, 8, 0, tzinfo=UTC)
    day_end = datetime(2026, 12, 16, 14, 30, tzinfo=UTC)
    assert calculate_night_minutes(day_start, day_end) == 0

    night_start = datetime(2026, 12, 16, 21, 0, tzinfo=UTC)
    night_end = datetime(2026, 12, 17, 1, 30, tzinfo=UTC)
    assert calculate_night_minutes(night_start, night_end) == 210


def test_timesheets_rbac_restricts_access_to_hr_and_sub_inspector(
    client: TestClient,
) -> None:
    for forbidden_role in ("traffic_manager", "inspector", "driver"):
        res = client.get(
            OVERVIEW_URL,
            headers={HEADER_ORG: DEMO_ORG_SLUG, HEADER_ROLE: forbidden_role},
        )
        assert res.status_code == 403

    for allowed_role in ("sub_inspector", "hr_finance", "admin"):
        res = client.get(
            OVERVIEW_URL,
            headers={HEADER_ORG: DEMO_ORG_SLUG, HEADER_ROLE: allowed_role},
        )
        assert res.status_code == 200


def test_timesheet_record_validate_lock_audit_and_csv_export(
    client: TestClient,
    timesheet_tenant: dict[str, str],
) -> None:
    slug = timesheet_tenant["org_slug"]
    service_day = "2026-12-22"
    trace_id = "timesheet-trace-48b"

    traffic_headers = {
        HEADER_ORG: slug,
        HEADER_ROLE: "traffic_manager",
    }
    sub_inspector_headers = {
        HEADER_ORG: slug,
        HEADER_ROLE: "sub_inspector",
        HEADER_REQUEST_ID: trace_id,
    }
    hr_headers = {
        HEADER_ORG: slug,
        HEADER_ROLE: "hr_finance",
        HEADER_REQUEST_ID: trace_id,
    }

    line_res = client.post(
        "/api/v1/dispatch/lines",
        headers=traffic_headers,
        json={
            "line_code": "L-48",
            "name": "Lanzadera Nocturna Norte",
            "origin": "Cochera Norte",
            "destination": "Terminal Carga",
            "default_depot": "Cochera Norte",
        },
    )
    assert line_res.status_code == 201
    line_id = line_res.json()["id"]

    tpl_res = client.post(
        f"/api/v1/dispatch/lines/{line_id}/templates",
        headers=traffic_headers,
        json={
            "service_code": "L48-N1",
            "departure_time": "20:00:00",
            "arrival_time": "23:00:00",
            "weekdays": "1,2,3,4,5,6,7",
        },
    )
    assert tpl_res.status_code == 201

    gen_res = client.post(
        "/api/v1/dispatch/expeditions/generate",
        headers=traffic_headers,
        json={"service_date": service_day},
    )
    assert gen_res.status_code == 200
    exp_id = gen_res.json()["expeditions"][0]["id"]

    assign_res = client.patch(
        f"/api/v1/dispatch/expeditions/{exp_id}/assign",
        headers=traffic_headers,
        json={
            "vehicle_id": timesheet_tenant["bus_id"],
            "driver_id": timesheet_tenant["driver_id"],
            "status": "completed",
        },
    )
    assert assign_res.status_code == 200

    initial_overview = client.get(
        OVERVIEW_URL,
        params={"service_date": service_day},
        headers=sub_inspector_headers,
    )
    assert initial_overview.status_code == 200
    assert initial_overview.json()["pending_expeditions_count"] == 1
    assert initial_overview.json()["entries_count"] == 0

    record_res = client.post(
        ENTRIES_URL,
        headers=sub_inspector_headers,
        json={
            "expedition_id": exp_id,
            "actual_start": "2026-12-22T20:00:00Z",
            "actual_end": "2026-12-22T23:30:00Z",
            "allowance_count": 1,
            "notes": "Retraso por niebla en acceso norte.",
        },
    )
    assert record_res.status_code == 200
    recorded = record_res.json()
    entry_id = recorded["id"]
    assert recorded["status"] == "draft"
    assert recorded["version"] == 1
    assert recorded["planned_minutes"] == 180
    assert recorded["actual_minutes"] == 210
    assert recorded["overtime_minutes"] == 30
    assert recorded["night_minutes"] == 90
    assert recorded["allowance_count"] == 1

    stale_update = client.post(
        ENTRIES_URL,
        headers=sub_inspector_headers,
        json={
            "expedition_id": exp_id,
            "actual_start": "2026-12-22T20:00:00Z",
            "actual_end": "2026-12-22T23:45:00Z",
            "allowance_count": 1,
            "expected_version": 99,
        },
    )
    assert stale_update.status_code == 409

    draft_csv = client.get(
        EXPORT_URL,
        params={"service_date": service_day, "validated_only": True},
        headers=hr_headers,
    )
    assert draft_csv.status_code == 200
    draft_rows = list(
        csv.reader(io.StringIO(draft_csv.text.lstrip("\ufeff")), delimiter=";")
    )
    assert len(draft_rows) == 1

    validate_res = client.patch(
        f"{ENTRIES_URL}/{entry_id}/validate",
        headers=hr_headers,
        json={
            "notes": "Validado para cierre de nómina diciembre.",
            "expected_version": 1,
        },
    )
    assert validate_res.status_code == 200
    validated = validate_res.json()
    assert validated["status"] == "validated"
    assert validated["version"] == 2
    assert validated["validated_by_role"] == "hr_finance"
    assert validated["validated_at"] is not None

    edit_after_validate = client.post(
        ENTRIES_URL,
        headers=sub_inspector_headers,
        json={
            "expedition_id": exp_id,
            "actual_start": "2026-12-22T20:00:00Z",
            "actual_end": "2026-12-22T23:00:00Z",
            "allowance_count": 0,
        },
    )
    assert edit_after_validate.status_code == 409

    export_res = client.get(
        EXPORT_URL,
        params={"service_date": service_day, "validated_only": True},
        headers=hr_headers,
    )
    assert export_res.status_code == 200
    assert export_res.headers["content-type"].startswith("text/csv")

    parsed_rows = list(
        csv.reader(io.StringIO(export_res.text.lstrip("\ufeff")), delimiter=";")
    )
    assert len(parsed_rows) == 2
    assert parsed_rows[0][0] == "Fecha"
    assert parsed_rows[1][1] == "L48-N1"
    assert parsed_rows[1][3] == "TCOND-48"
    assert parsed_rows[1][12] == "30"
    assert parsed_rows[1][13] == "90"
    assert parsed_rows[1][14] == "1"
    assert parsed_rows[1][15] == "validated"

    logs = asyncio.run(
        _fetch_timesheet_audit_logs(
            uuid.UUID(timesheet_tenant["org_id"]),
            entry_id,
        )
    )
    assert [entry.action for entry in logs] == [
        "timesheet.recorded",
        "timesheet.validated",
    ]
    assert all(entry.request_id == trace_id for entry in logs)