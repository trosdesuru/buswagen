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
INCIDENTS_URL = "/api/v1/incidents"
INCIDENTS_OVERVIEW_URL = "/api/v1/incidents/overview"
DEPOT_SUR = "Cocheras Sur"


async def _create_incident_tenant_fixture(slug: str) -> dict[str, str]:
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
                name="Incidencias Test S.L.",
                slug=slug,
                tax_id="B00000043",
                is_demo=True,
                is_active=True,
            )
            session.add(org)
            await session.flush()

            bus_original = Vehicle(
                organization_id=org.id,
                fleet_code="IBUS-01",
                plate_number=f"I-{suffix}-1",
                model_name="MAN Lion's Intercity",
                capacity=57,
                depot_name=DEPOT_SUR,
                status=VehicleStatus.ACTIVE,
            )
            bus_reserve = Vehicle(
                organization_id=org.id,
                fleet_code="IBUS-02",
                plate_number=f"I-{suffix}-2",
                model_name="Scania Touring HD",
                capacity=55,
                depot_name=DEPOT_SUR,
                status=VehicleStatus.RESERVE,
            )
            bus_maint = Vehicle(
                organization_id=org.id,
                fleet_code="IBUS-03",
                plate_number=f"I-{suffix}-3",
                model_name="Irisbus Crossway",
                capacity=59,
                depot_name=DEPOT_SUR,
                status=VehicleStatus.MAINTENANCE,
            )
            driver_original = Driver(
                organization_id=org.id,
                employee_code="ICOND-01",
                full_name="Elena Prueba",
                license_number="D-9100001",
                phone="+34 600 900 001",
                status=DriverStatus.ON_DUTY,
            )
            driver_relief = Driver(
                organization_id=org.id,
                employee_code="ICOND-02",
                full_name="Antonio Relevo",
                license_number="D-9100002",
                phone="+34 600 900 002",
                status=DriverStatus.AVAILABLE,
            )
            session.add_all(
                [
                    bus_original,
                    bus_reserve,
                    bus_maint,
                    driver_original,
                    driver_relief,
                ]
            )
            await session.commit()

            return {
                "org_id": str(org.id),
                "org_slug": slug,
                "bus_original_id": str(bus_original.id),
                "bus_reserve_id": str(bus_reserve.id),
                "bus_maint_id": str(bus_maint.id),
                "driver_original_id": str(driver_original.id),
                "driver_relief_id": str(driver_relief.id),
            }
    finally:
        await engine.dispose()


async def _delete_incident_tenant_fixture(slug: str) -> None:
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


async def _fetch_incident_audit_logs(
    org_id: uuid.UUID,
    incident_id: str,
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
                    AuditLog.entity_type == "operational_incident",
                    AuditLog.entity_id == incident_id,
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
def incident_tenant() -> Iterator[dict[str, str]]:
    slug = f"test-inc-{uuid.uuid4().hex[:8]}"
    data = asyncio.run(_create_incident_tenant_fixture(slug))
    try:
        yield data
    finally:
        asyncio.run(_delete_incident_tenant_fixture(slug))


def test_demo_incidents_overview_and_relief_candidates(
    client: TestClient,
) -> None:
    headers = {
        HEADER_ORG: DEMO_ORG_SLUG,
        HEADER_ROLE: "traffic_manager",
    }
    overview_res = client.get(INCIDENTS_OVERVIEW_URL, headers=headers)
    assert overview_res.status_code == 200

    body = overview_res.json()
    assert body["organization_slug"] == DEMO_ORG_SLUG
    assert body["open_count"] >= 1
    assert len(body["incidents"]) >= 1

    l09_incident = next(
        (
            item
            for item in body["incidents"]
            if item["expedition"]["service_code"] == "L09-M1"
        ),
        None,
    )
    assert l09_incident is not None
    assert l09_incident["incident_type"] == "breakdown"
    assert l09_incident["severity"] == "high"

    candidates_res = client.get(
        f"{INCIDENTS_URL}/{l09_incident['id']}/relief-candidates",
        headers=headers,
    )
    assert candidates_res.status_code == 200
    candidates = candidates_res.json()
    assert candidates["service_code"] == "L09-M1"
    assert candidates["target_depot"] == DEPOT_SUR

    vehicle_codes = [v["vehicle"]["fleet_code"] for v in candidates["vehicles"]]
    assert "BUS-103" in vehicle_codes
    assert "BUS-102" not in vehicle_codes
    assert "BUS-104" not in vehicle_codes

    driver_codes = [d["driver"]["employee_code"] for d in candidates["drivers"]]
    assert "COND-005" not in driver_codes


def test_incident_lifecycle_rbac_hot_swap_optimistic_lock_and_audit(
    client: TestClient,
    incident_tenant: dict[str, str],
) -> None:
    slug = incident_tenant["org_slug"]
    trace_id = "incident-trace-43"
    traffic_headers = {
        HEADER_ORG: slug,
        HEADER_ROLE: "traffic_manager",
        HEADER_REQUEST_ID: trace_id,
    }

    line_res = client.post(
        "/api/v1/dispatch/lines",
        headers=traffic_headers,
        json={
            "line_code": "L-43",
            "name": "Línea Incidencias Sur",
            "origin": DEPOT_SUR,
            "destination": "Estación Central",
            "default_depot": DEPOT_SUR,
        },
    )
    assert line_res.status_code == 201
    line_id = line_res.json()["id"]

    tpl_res = client.post(
        f"/api/v1/dispatch/lines/{line_id}/templates",
        headers=traffic_headers,
        json={
            "service_code": "L43-M1",
            "departure_time": "07:00:00",
            "arrival_time": "10:00:00",
            "weekdays": "1,2,3,4,5,6,7",
        },
    )
    assert tpl_res.status_code == 201

    gen_res = client.post(
        "/api/v1/dispatch/expeditions/generate",
        headers=traffic_headers,
        json={"service_date": "2026-12-18"},
    )
    assert gen_res.status_code == 200
    exp_id = gen_res.json()["expeditions"][0]["id"]

    assign_res = client.patch(
        f"/api/v1/dispatch/expeditions/{exp_id}/assign",
        headers=traffic_headers,
        json={
            "vehicle_id": incident_tenant["bus_original_id"],
            "driver_id": incident_tenant["driver_original_id"],
            "status": "in_progress",
        },
    )
    assert assign_res.status_code == 200

    hr_forbidden = client.post(
        INCIDENTS_URL,
        headers={HEADER_ORG: slug, HEADER_ROLE: "hr_finance"},
        json={
            "expedition_id": exp_id,
            "incident_type": "breakdown",
            "severity": "high",
            "title": "Intento desde RRHH",
        },
    )
    assert hr_forbidden.status_code == 403

    report_res = client.post(
        INCIDENTS_URL,
        headers={
            HEADER_ORG: slug,
            HEADER_ROLE: "sub_inspector",
            HEADER_REQUEST_ID: trace_id,
        },
        json={
            "expedition_id": exp_id,
            "incident_type": "breakdown",
            "severity": "critical",
            "title": "Fallo en alternador en ruta",
            "description": "Testigo de batería encendido en salida sur.",
        },
    )
    assert report_res.status_code == 201
    reported = report_res.json()
    incident_id = reported["id"]
    assert reported["status"] == "open"
    assert reported["version"] == 1
    assert reported["expedition"]["status"] == "incident"

    sub_resolve_forbidden = client.patch(
        f"{INCIDENTS_URL}/{incident_id}/resolve",
        headers={HEADER_ORG: slug, HEADER_ROLE: "sub_inspector"},
        json={"status": "resolved"},
    )
    assert sub_resolve_forbidden.status_code == 403

    inspector_headers = {
        HEADER_ORG: slug,
        HEADER_ROLE: "inspector",
        HEADER_REQUEST_ID: trace_id,
    }

    stale_lock = client.patch(
        f"{INCIDENTS_URL}/{incident_id}/resolve",
        headers=inspector_headers,
        json={"status": "resolved", "expected_version": 99},
    )
    assert stale_lock.status_code == 409
    assert "concurrencia" in stale_lock.json()["detail"].lower()

    maint_bus_conflict = client.patch(
        f"{INCIDENTS_URL}/{incident_id}/resolve",
        headers=inspector_headers,
        json={
            "status": "resolved",
            "replacement_vehicle_id": incident_tenant["bus_maint_id"],
            "expected_version": 1,
        },
    )
    assert maint_bus_conflict.status_code == 409

    resolve_res = client.patch(
        f"{INCIDENTS_URL}/{incident_id}/resolve",
        headers=inspector_headers,
        json={
            "status": "resolved",
            "replacement_vehicle_id": incident_tenant["bus_reserve_id"],
            "mark_original_vehicle_maintenance": True,
            "resolution_notes": "Relevo en caliente con unidad de reserva IBUS-02.",
            "expected_version": 1,
        },
    )
    assert resolve_res.status_code == 200
    resolved = resolve_res.json()
    assert resolved["status"] == "resolved"
    assert resolved["version"] == 2
    assert resolved["resolved_at"] is not None
    assert resolved["replacement_vehicle_id"] == incident_tenant["bus_reserve_id"]
    assert resolved["expedition"]["vehicle_id"] == incident_tenant["bus_reserve_id"]
    assert resolved["expedition"]["status"] == "in_progress"

    re_resolve = client.patch(
        f"{INCIDENTS_URL}/{incident_id}/resolve",
        headers=inspector_headers,
        json={"status": "in_progress", "expected_version": 2},
    )
    assert re_resolve.status_code == 409

    vehicles_res = client.get("/api/v1/fleet/vehicles", headers=traffic_headers)
    assert vehicles_res.status_code == 200
    status_by_code = {v["fleet_code"]: v["status"] for v in vehicles_res.json()}
    assert status_by_code["IBUS-01"] == "maintenance"
    assert status_by_code["IBUS-02"] == "active"

    logs = asyncio.run(
        _fetch_incident_audit_logs(uuid.UUID(incident_tenant["org_id"]), incident_id)
    )
    assert len(logs) == 2
    assert [entry.action for entry in logs] == [
        "incident.reported",
        "incident.resolved",
    ]
    assert all(entry.request_id == trace_id for entry in logs)