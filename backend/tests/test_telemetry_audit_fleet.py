import asyncio
import uuid
from collections.abc import Iterator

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

HEADER_ORG = "X-Org-Slug"
HEADER_ROLE = "X-User-Role"
HEADER_REQUEST_ID = "X-Request-ID"
DEMO_ORG_SLUG = "autocares-demo"


async def _create_tenant_fixture(slug: str) -> dict[str, str]:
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
                name="Audit & Telemetry Org S.L.",
                slug=slug,
                tax_id="B00000099",
                is_demo=True,
                is_active=True,
            )
            session.add(org)
            await session.flush()

            bus = Vehicle(
                organization_id=org.id,
                fleet_code="ABUS-01",
                plate_number=f"A-{suffix}-1",
                model_name="Mercedes Intouro",
                capacity=55,
                depot_name="Cochera Test",
                status=VehicleStatus.ACTIVE,
            )
            driver = Driver(
                organization_id=org.id,
                employee_code="ACOND-01",
                full_name="Conductor Auditoría",
                license_number="D-8000001",
                phone="+34 600 111 222",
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


async def _delete_tenant_fixture(slug: str) -> None:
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


async def _fetch_audit_entries(
    org_id: uuid.UUID,
    entity_id: str,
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
                    AuditLog.entity_id == entity_id,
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
def audit_tenant() -> Iterator[dict[str, str]]:
    slug = f"test-audit-{uuid.uuid4().hex[:8]}"
    data = asyncio.run(_create_tenant_fixture(slug))
    try:
        yield data
    finally:
        asyncio.run(_delete_tenant_fixture(slug))


def test_request_id_telemetry_generates_echoes_and_sanitizes(
    client: TestClient,
) -> None:
    auto_res = client.get("/health")
    assert auto_res.status_code == 200
    generated_id = auto_res.headers.get(HEADER_REQUEST_ID)
    assert generated_id is not None
    assert len(generated_id) == 32

    custom_id = "trace-buswagen-38d"
    echo_res = client.get("/health", headers={HEADER_REQUEST_ID: custom_id})
    assert echo_res.status_code == 200
    assert echo_res.headers.get(HEADER_REQUEST_ID) == custom_id

    dirty_res = client.get(
        "/health",
        headers={HEADER_REQUEST_ID: "invalid header with spaces!"},
    )
    assert dirty_res.status_code == 200
    sanitized_id = dirty_res.headers.get(HEADER_REQUEST_ID)
    assert sanitized_id is not None
    assert sanitized_id != "invalid header with spaces!"
    assert len(sanitized_id) == 32


def test_optimistic_lock_and_audit_log_on_expedition_assignment(
    client: TestClient,
    audit_tenant: dict[str, str],
) -> None:
    trace_id = "audit-trace-38d"
    headers = {
        HEADER_ORG: audit_tenant["org_slug"],
        HEADER_ROLE: "traffic_manager",
        HEADER_REQUEST_ID: trace_id,
    }

    line_res = client.post(
        "/api/v1/dispatch/lines",
        headers=headers,
        json={
            "line_code": "L-88",
            "name": "Línea Auditoría",
            "origin": "Origen A",
            "destination": "Destino B",
        },
    )
    assert line_res.status_code == 201
    line_id = line_res.json()["id"]

    tpl_res = client.post(
        f"/api/v1/dispatch/lines/{line_id}/templates",
        headers=headers,
        json={
            "service_code": "L88-M1",
            "departure_time": "09:00:00",
            "arrival_time": "11:30:00",
            "weekdays": "1,2,3,4,5,6,7",
        },
    )
    assert tpl_res.status_code == 201

    gen_res = client.post(
        "/api/v1/dispatch/expeditions/generate",
        headers=headers,
        json={"service_date": "2026-12-16"},
    )
    assert gen_res.status_code == 200
    expedition = gen_res.json()["expeditions"][0]
    exp_id = expedition["id"]
    assert expedition["version"] == 1

    assign_url = f"/api/v1/dispatch/expeditions/{exp_id}/assign"
    first_assign = client.patch(
        assign_url,
        headers=headers,
        json={
            "vehicle_id": audit_tenant["bus_id"],
            "driver_id": audit_tenant["driver_id"],
            "expected_version": 1,
        },
    )
    assert first_assign.status_code == 200
    assert first_assign.json()["version"] == 2
    assert first_assign.json()["status"] == "scheduled"

    stale_assign = client.patch(
        assign_url,
        headers=headers,
        json={
            "vehicle_id": None,
            "driver_id": None,
            "expected_version": 1,
        },
    )
    assert stale_assign.status_code == 409
    assert "concurrencia" in stale_assign.json()["detail"].lower()

    logs = asyncio.run(
        _fetch_audit_entries(uuid.UUID(audit_tenant["org_id"]), exp_id)
    )
    assert len(logs) == 1
    entry = logs[0]
    assert entry.action == "expedition.assigned"
    assert entry.actor_role == "traffic_manager"
    assert entry.request_id == trace_id
    assert entry.changes["before"] == {
        "vehicle_id": None,
        "driver_id": None,
        "status": "unassigned",
        "notes": None,
        "version": 1,
    }
    assert entry.changes["after"] == {
        "vehicle_id": audit_tenant["bus_id"],
        "driver_id": audit_tenant["driver_id"],
        "status": "scheduled",
        "notes": None,
        "version": 2,
    }


def test_fleet_and_leads_endpoints_enforce_rbac_and_validation(
    client: TestClient,
    audit_tenant: dict[str, str],
) -> None:
    driver_forbidden = client.get(
        "/api/v1/fleet/overview",
        headers={HEADER_ORG: DEMO_ORG_SLUG, HEADER_ROLE: "driver"},
    )
    assert driver_forbidden.status_code == 403

    inspector_create = client.post(
        "/api/v1/fleet/vehicles",
        headers={HEADER_ORG: audit_tenant["org_slug"], HEADER_ROLE: "inspector"},
        json={
            "fleet_code": "ABUS-99",
            "plate_number": "9999-ZZZ",
            "model_name": "Volvo Test",
        },
    )
    assert inspector_create.status_code == 403

    traffic_headers = {
        HEADER_ORG: audit_tenant["org_slug"],
        HEADER_ROLE: "traffic_manager",
    }
    created_bus = client.post(
        "/api/v1/fleet/vehicles",
        headers=traffic_headers,
        json={
            "fleet_code": "ABUS-02",
            "plate_number": "7777-AUD",
            "model_name": "Scania Touring",
            "capacity": 59,
        },
    )
    assert created_bus.status_code == 201

    dup_bus = client.post(
        "/api/v1/fleet/vehicles",
        headers=traffic_headers,
        json={
            "fleet_code": "ABUS-03",
            "plate_number": "7777-AUD",
            "model_name": "Scania Duplicado",
        },
    )
    assert dup_bus.status_code == 409

    bad_lead = client.post(
        "/api/v1/leads/demo-access",
        json={
            "full_name": "Laura Martínez",
            "company_name": "Autocares Test",
            "email": "correo-invalido",
            "fleet_size": "11_30",
            "primary_pain": "excel_planning",
        },
    )
    assert bad_lead.status_code == 422

    ok_lead = client.post(
        "/api/v1/leads/demo-access",
        json={
            "full_name": "Laura Martínez",
            "company_name": "Autocares Test",
            "email": "laura@autocarestest.es",
            "fleet_size": "11_30",
            "primary_pain": "excel_planning",
        },
    )
    assert ok_lead.status_code == 201
    assert ok_lead.json()["demo_org_slug"] == DEMO_ORG_SLUG
    assert ok_lead.json()["redirect_path"] == "/dispatch?demo=1"