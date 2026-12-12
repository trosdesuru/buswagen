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
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.models.organization import Organization

BASE_DISPATCH_URL = "/api/v1/dispatch"
LINES_URL = f"{BASE_DISPATCH_URL}/lines"
GENERATE_URL = f"{BASE_DISPATCH_URL}/expeditions/generate"
BOARD_URL = f"{BASE_DISPATCH_URL}/board"
HEADER_ORG = "X-Org-Slug"
HEADER_ROLE = "X-User-Role"
DEMO_ORG_SLUG = "autocares-demo"
ROLE_TRAFFIC = "traffic_manager"
ALL_DAYS = "1,2,3,4,5,6,7"


async def _create_isolated_tenant(slug: str) -> dict[str, str]:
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
                name="Test Dispatch Org S.L.",
                slug=slug,
                tax_id="B00000001",
                is_demo=True,
                is_active=True,
            )
            session.add(org)
            await session.flush()

            bus_ok = Vehicle(
                organization_id=org.id,
                fleet_code="TBUS-01",
                plate_number=f"T-{suffix}-1",
                model_name="Mercedes Test",
                capacity=55,
                depot_name="Cochera Test",
                status=VehicleStatus.ACTIVE,
            )
            bus_maint = Vehicle(
                organization_id=org.id,
                fleet_code="TBUS-02",
                plate_number=f"T-{suffix}-2",
                model_name="Volvo Taller",
                capacity=55,
                depot_name="Cochera Test",
                status=VehicleStatus.MAINTENANCE,
            )
            drv_ok = Driver(
                organization_id=org.id,
                employee_code="TCOND-01",
                full_name="Conductora Prueba",
                license_number="D-9000001",
                phone="+34 600 000 001",
                status=DriverStatus.AVAILABLE,
            )
            drv_rest = Driver(
                organization_id=org.id,
                employee_code="TCOND-02",
                full_name="Conductor Descanso",
                license_number="D-9000002",
                phone="+34 600 000 002",
                status=DriverStatus.REST,
            )
            session.add_all([bus_ok, bus_maint, drv_ok, drv_rest])
            await session.commit()

            return {
                "org_slug": slug,
                "bus_ok_id": str(bus_ok.id),
                "bus_maint_id": str(bus_maint.id),
                "drv_ok_id": str(drv_ok.id),
                "drv_rest_id": str(drv_rest.id),
            }
    finally:
        await engine.dispose()


async def _delete_isolated_tenant(slug: str) -> None:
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


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def isolated_tenant() -> Iterator[dict[str, str]]:
    slug = f"test-dispatch-{uuid.uuid4().hex[:8]}"
    tenant_data = asyncio.run(_create_isolated_tenant(slug))
    try:
        yield tenant_data
    finally:
        asyncio.run(_delete_isolated_tenant(slug))


def _headers(org_slug: str, role: str = ROLE_TRAFFIC) -> dict[str, str]:
    return {HEADER_ORG: org_slug, HEADER_ROLE: role}


def _create_overlapping_templates(
    client: TestClient,
    headers: dict[str, str],
    line_id: str,
    prefix: str,
) -> None:
    tpl_url = f"{LINES_URL}/{line_id}/templates"
    tpl_one = client.post(
        tpl_url,
        headers=headers,
        json={
            "service_code": f"{prefix}-M1",
            "departure_time": "08:00:00",
            "arrival_time": "11:00:00",
            "weekdays": ALL_DAYS,
        },
    )
    assert tpl_one.status_code == 201

    tpl_two = client.post(
        tpl_url,
        headers=headers,
        json={
            "service_code": f"{prefix}-M2",
            "departure_time": "10:00:00",
            "arrival_time": "12:00:00",
            "weekdays": ALL_DAYS,
        },
    )
    assert tpl_two.status_code == 201


def test_get_demo_dispatch_board_returns_seeded_operations(
    client: TestClient,
) -> None:
    response = client.get(BOARD_URL, headers=_headers(DEMO_ORG_SLUG))
    assert response.status_code == 200

    body = response.json()
    assert body["organization_slug"] == DEMO_ORG_SLUG
    assert body["drivers_count"] >= 6
    assert body["total_vehicles_count"] >= 6

    unassigned_codes = {item["service_code"] for item in body["unassigned_expeditions"]}
    assert "L12-T1" in unassigned_codes

    drivers_by_code = {
        row["driver"]["employee_code"]: row for row in body["drivers"]
    }
    cond_001 = drivers_by_code["COND-001"]
    assert cond_001["monthly_minutes"] >= 385
    assert any(
        exp["service_code"] == "L04-M1" for exp in cond_001["active_expeditions"]
    )
    assert any(
        exp["service_code"] == "L04-M2" for exp in cond_001["upcoming_expeditions"]
    )


def test_dispatch_rbac_blocks_driver_read_and_inspector_plan(
    client: TestClient,
) -> None:
    driver_res = client.get(BOARD_URL, headers=_headers(DEMO_ORG_SLUG, "driver"))
    assert driver_res.status_code == 403

    inspector_read = client.get(
        LINES_URL,
        headers=_headers(DEMO_ORG_SLUG, "inspector"),
    )
    assert inspector_read.status_code == 200

    inspector_write = client.post(
        LINES_URL,
        headers=_headers(DEMO_ORG_SLUG, "inspector"),
        json={
            "line_code": "L-99",
            "name": "Línea No Autorizada",
            "origin": "Origen Test",
            "destination": "Destino Test",
        },
    )
    assert inspector_write.status_code == 403


def test_lines_templates_and_idempotent_generation_flow(
    client: TestClient,
    isolated_tenant: dict[str, str],
) -> None:
    headers = _headers(isolated_tenant["org_slug"])

    line_res = client.post(
        LINES_URL,
        headers=headers,
        json={
            "line_code": "l-90",
            "name": "Lanzadera Industrial",
            "origin": "Cochera Test",
            "destination": "Polígono Norte",
            "estimated_km": 18.5,
            "estimated_minutes": 180,
        },
    )
    assert line_res.status_code == 201
    line_id = line_res.json()["id"]
    assert line_res.json()["line_code"] == "L-90"

    dup_line_res = client.post(
        LINES_URL,
        headers=headers,
        json={
            "line_code": "L-90",
            "name": "Línea Duplicada",
            "origin": "Origen Duplicado",
            "destination": "Destino Duplicado",
        },
    )
    assert dup_line_res.status_code == 409

    _create_overlapping_templates(client, headers, line_id, "L90")

    first_gen = client.post(
        GENERATE_URL,
        headers=headers,
        json={"service_date": "2026-12-14"},
    )
    assert first_gen.status_code == 200
    assert first_gen.json()["created_count"] == 2
    assert first_gen.json()["skipped_count"] == 0

    second_gen = client.post(
        GENERATE_URL,
        headers=headers,
        json={"service_date": "2026-12-14"},
    )
    assert second_gen.status_code == 200
    assert second_gen.json()["created_count"] == 0
    assert second_gen.json()["skipped_count"] == 2


def test_assignment_enforces_conflicts_and_tenant_isolation(
    client: TestClient,
    isolated_tenant: dict[str, str],
) -> None:
    headers = _headers(isolated_tenant["org_slug"])

    line_res = client.post(
        LINES_URL,
        headers=headers,
        json={
            "line_code": "L-91",
            "name": "Línea Conflictos",
            "origin": "Cochera Sur",
            "destination": "Estación Central",
        },
    )
    assert line_res.status_code == 201
    _create_overlapping_templates(client, headers, line_res.json()["id"], "L91")

    gen_res = client.post(
        GENERATE_URL,
        headers=headers,
        json={"service_date": "2026-12-15"},
    )
    assert gen_res.status_code == 200

    exps_res = client.get(
        f"{BASE_DISPATCH_URL}/expeditions",
        params={"service_date": "2026-12-15"},
        headers=headers,
    )
    assert exps_res.status_code == 200
    by_code = {item["service_code"]: item for item in exps_res.json()}
    exp_m1_id = by_code["L91-M1"]["id"]
    exp_m2_id = by_code["L91-M2"]["id"]

    assign_m1_url = f"{BASE_DISPATCH_URL}/expeditions/{exp_m1_id}/assign"
    assign_m2_url = f"{BASE_DISPATCH_URL}/expeditions/{exp_m2_id}/assign"

    maint_res = client.patch(
        assign_m1_url,
        headers=headers,
        json={"vehicle_id": isolated_tenant["bus_maint_id"]},
    )
    assert maint_res.status_code == 409
    assert "taller" in maint_res.json()["detail"]

    rest_res = client.patch(
        assign_m1_url,
        headers=headers,
        json={"driver_id": isolated_tenant["drv_rest_id"]},
    )
    assert rest_res.status_code == 409
    assert "descanso" in rest_res.json()["detail"]

    demo_vehicles = client.get(
        "/api/v1/fleet/vehicles",
        headers=_headers(DEMO_ORG_SLUG),
    )
    assert demo_vehicles.status_code == 200
    foreign_bus_id = demo_vehicles.json()[0]["id"]

    cross_tenant_res = client.patch(
        assign_m1_url,
        headers=headers,
        json={"vehicle_id": foreign_bus_id},
    )
    assert cross_tenant_res.status_code == 404

    ok_res = client.patch(
        assign_m1_url,
        headers=headers,
        json={
            "vehicle_id": isolated_tenant["bus_ok_id"],
            "driver_id": isolated_tenant["drv_ok_id"],
        },
    )
    assert ok_res.status_code == 200
    assert ok_res.json()["status"] == "scheduled"
    assert ok_res.json()["vehicle"]["fleet_code"] == "TBUS-01"
    assert ok_res.json()["driver"]["employee_code"] == "TCOND-01"

    overlap_res = client.patch(
        assign_m2_url,
        headers=headers,
        json={"driver_id": isolated_tenant["drv_ok_id"]},
    )
    assert overlap_res.status_code == 409
    assert "L91-M1" in overlap_res.json()["detail"]

    unassign_res = client.patch(
        assign_m1_url,
        headers=headers,
        json={"vehicle_id": None, "driver_id": None},
    )
    assert unassign_res.status_code == 200
    assert unassign_res.json()["status"] == "unassigned"

    reassigned_m2 = client.patch(
        assign_m2_url,
        headers=headers,
        json={
            "vehicle_id": isolated_tenant["bus_ok_id"],
            "driver_id": isolated_tenant["drv_ok_id"],
        },
    )
    assert reassigned_m2.status_code == 200
    assert reassigned_m2.json()["status"] == "scheduled"