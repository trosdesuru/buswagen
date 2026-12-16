import asyncio
import json
import threading
import time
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
from app.core.events import TenantEvent, tenant_event_broker
from app.main import app
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.models.organization import Organization

HEADER_ORG = "X-Org-Slug"
HEADER_ROLE = "X-User-Role"
DEMO_ORG_SLUG = "autocares-demo"
STREAM_URL = "/api/v1/events/stream"


async def _create_sse_tenant(slug: str) -> dict[str, str]:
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
                name="SSE Live Sync Test S.L.",
                slug=slug,
                tax_id="B00000047",
                is_demo=True,
                is_active=True,
            )
            session.add(org)
            await session.flush()

            bus = Vehicle(
                organization_id=org.id,
                fleet_code="SBUS-01",
                plate_number=f"S-{suffix}-1",
                model_name="Mercedes Intouro SSE",
                capacity=55,
                depot_name="Cochera SSE",
                status=VehicleStatus.ACTIVE,
            )
            driver = Driver(
                organization_id=org.id,
                employee_code="SCOND-01",
                full_name="Conductor SSE",
                license_number="D-9470001",
                phone="+34 600 470 001",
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


async def _delete_sse_tenant(slug: str) -> None:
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


def _wait_for_subscriber(org_id: uuid.UUID, timeout_seconds: float = 2.0) -> None:
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        if tenant_event_broker.subscriber_count(org_id) >= 1:
            return
        time.sleep(0.02)
    raise TimeoutError("El cliente SSE no se suscribió dentro del tiempo esperado.")


def _consume_single_sse_event(
    client: TestClient,
    org_slug: str,
    role: str,
    collected: list[tuple[str, dict[str, object]]],
    errors: list[BaseException],
) -> None:
    try:
        with client.stream(
            "GET",
            STREAM_URL,
            params={"org_slug": org_slug, "role": role, "max_events": 1},
        ) as response:
            assert response.status_code == 200
            assert response.headers["content-type"].startswith("text/event-stream")

            event_name = ""
            for raw_line in response.iter_lines():
                if raw_line.startswith("event: "):
                    event_name = raw_line.removeprefix("event: ").strip()
                elif raw_line.startswith("data: "):
                    payload = json.loads(raw_line.removeprefix("data: "))
                    assert isinstance(payload, dict)
                    collected.append((event_name, payload))
                    return
    except BaseException as exc:  # noqa: BLE001
        errors.append(exc)


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def sse_tenant() -> Iterator[dict[str, str]]:
    slug = f"test-sse-{uuid.uuid4().hex[:8]}"
    data = asyncio.run(_create_sse_tenant(slug))
    try:
        yield data
    finally:
        asyncio.run(_delete_sse_tenant(slug))


def test_broker_enforces_tenant_isolation_and_queue_bounds() -> None:
    async def _run() -> None:
        org_a = uuid.uuid4()
        org_b = uuid.uuid4()

        async with (
            tenant_event_broker.subscribe(org_a, maxsize=2) as queue_a,
            tenant_event_broker.subscribe(org_b, maxsize=2) as queue_b,
        ):
            assert tenant_event_broker.subscriber_count(org_a) == 1
            assert tenant_event_broker.subscriber_count(org_b) == 1

            delivered = tenant_event_broker.publish(
                TenantEvent(
                    event_type="dispatch.updated",
                    organization_id=org_a,
                    entity_id="exp-1",
                    service_code="L04-M1",
                )
            )
            assert delivered == 1
            assert queue_b.empty()

            received = queue_a.get_nowait()
            assert received.event_type == "dispatch.updated"
            assert received.service_code == "L04-M1"
            assert "event: dispatch.updated\n" in received.to_sse_frame()

        assert tenant_event_broker.subscriber_count(org_a) == 0
        assert tenant_event_broker.subscriber_count(org_b) == 0

    asyncio.run(_run())


def test_sse_stream_blocks_unauthorized_role_and_unknown_org(
    client: TestClient,
) -> None:
    forbidden_res = client.get(
        STREAM_URL,
        params={"org_slug": DEMO_ORG_SLUG, "role": "driver"},
    )
    assert forbidden_res.status_code == 403

    not_found_res = client.get(
        STREAM_URL,
        params={"org_slug": "org-inexistente-sse", "role": "traffic_manager"},
    )
    assert not_found_res.status_code == 404


def test_sse_stream_emits_dispatch_and_incident_updates_live(
    client: TestClient,
    sse_tenant: dict[str, str],
) -> None:
    slug = sse_tenant["org_slug"]
    org_uuid = uuid.UUID(sse_tenant["org_id"])
    headers = {HEADER_ORG: slug, HEADER_ROLE: "traffic_manager"}

    line_res = client.post(
        "/api/v1/dispatch/lines",
        headers=headers,
        json={
            "line_code": "L-47",
            "name": "Línea Tiempo Real SSE",
            "origin": "Cochera SSE",
            "destination": "Estación Central",
            "default_depot": "Cochera SSE",
        },
    )
    assert line_res.status_code == 201
    line_id = line_res.json()["id"]

    tpl_res = client.post(
        f"/api/v1/dispatch/lines/{line_id}/templates",
        headers=headers,
        json={
            "service_code": "L47-M1",
            "departure_time": "08:00:00",
            "arrival_time": "10:30:00",
            "weekdays": "1,2,3,4,5,6,7",
        },
    )
    assert tpl_res.status_code == 201

    gen_res = client.post(
        "/api/v1/dispatch/expeditions/generate",
        headers=headers,
        json={"service_date": "2026-12-20"},
    )
    assert gen_res.status_code == 200
    exp_id = gen_res.json()["expeditions"][0]["id"]

    dispatch_events: list[tuple[str, dict[str, object]]] = []
    dispatch_errors: list[BaseException] = []
    dispatch_thread = threading.Thread(
        target=_consume_single_sse_event,
        args=(client, slug, "inspector", dispatch_events, dispatch_errors),
        daemon=True,
    )
    dispatch_thread.start()
    _wait_for_subscriber(org_uuid)

    assign_res = client.patch(
        f"/api/v1/dispatch/expeditions/{exp_id}/assign",
        headers=headers,
        json={
            "vehicle_id": sse_tenant["bus_id"],
            "driver_id": sse_tenant["driver_id"],
            "status": "in_progress",
        },
    )
    assert assign_res.status_code == 200

    dispatch_thread.join(timeout=3.0)
    assert not dispatch_errors
    assert len(dispatch_events) == 1
    assert dispatch_events[0][0] == "dispatch.updated"
    assert dispatch_events[0][1]["service_code"] == "L47-M1"
    assert dispatch_events[0][1]["organization_id"] == sse_tenant["org_id"]

    incident_events: list[tuple[str, dict[str, object]]] = []
    incident_errors: list[BaseException] = []
    incident_thread = threading.Thread(
        target=_consume_single_sse_event,
        args=(client, slug, "traffic_manager", incident_events, incident_errors),
        daemon=True,
    )
    incident_thread.start()
    _wait_for_subscriber(org_uuid)

    report_res = client.post(
        "/api/v1/incidents",
        headers={HEADER_ORG: slug, HEADER_ROLE: "inspector"},
        json={
            "expedition_id": exp_id,
            "incident_type": "delay",
            "severity": "medium",
            "title": "Retraso por tráfico en acceso sur",
        },
    )
    assert report_res.status_code == 201

    incident_thread.join(timeout=3.0)
    assert not incident_errors
    assert len(incident_events) == 1
    assert incident_events[0][0] == "incident.updated"
    assert incident_events[0][1]["service_code"] == "L47-M1"