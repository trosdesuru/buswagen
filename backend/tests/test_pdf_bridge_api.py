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
from app.models.organization import Organization

HEADER_ORG = "X-Org-Slug"
HEADER_ROLE = "X-User-Role"
HEADER_REQUEST_ID = "X-Request-ID"
DEMO_ORG_SLUG = "autocares-demo"
DISPATCH_URL = "/api/v1/dispatch"


async def _create_isolated_org(slug: str) -> uuid.UUID:
    engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    try:
        async with session_factory() as session:
            org = Organization(
                name="PDF Isolation Test S.L.",
                slug=slug,
                tax_id="B00000049",
                is_demo=True,
                is_active=True,
            )
            session.add(org)
            await session.commit()
            return org.id
    finally:
        await engine.dispose()


async def _delete_isolated_org(slug: str) -> None:
    engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    try:
        async with session_factory() as session:
            res = await session.execute(
                select(Organization).where(Organization.slug == slug)
            )
            org = res.scalar_one_or_none()
            if org is not None:
                await session.delete(org)
                await session.commit()
    finally:
        await engine.dispose()


async def _fetch_document_audit_logs(entity_id: str) -> list[AuditLog]:
    engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
    session_factory = async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    try:
        async with session_factory() as session:
            res = await session.execute(
                select(AuditLog)
                .where(
                    AuditLog.entity_id == entity_id,
                    AuditLog.action.like("document.%"),
                )
                .order_by(AuditLog.created_at.asc())
            )
            return list(res.scalars().all())
    finally:
        await engine.dispose()


@pytest.fixture(scope="module")
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture(scope="module")
def foreign_org_slug() -> Iterator[str]:
    slug = f"test-pdf-{uuid.uuid4().hex[:8]}"
    asyncio.run(_create_isolated_org(slug))
    try:
        yield slug
    finally:
        asyncio.run(_delete_isolated_org(slug))


def test_dual_pdf_bridge_generates_service_sheet_and_manifest_with_audit(
    client: TestClient,
    foreign_org_slug: str,
) -> None:
    trace_id = f"pdf-bridge-trace-{uuid.uuid4().hex[:8]}"
    headers = {
        HEADER_ORG: DEMO_ORG_SLUG,
        HEADER_ROLE: "traffic_manager",
        HEADER_REQUEST_ID: trace_id,
    }

    board_res = client.get(f"{DISPATCH_URL}/board", headers=headers)
    assert board_res.status_code == 200
    expedition = board_res.json()["drivers"][0]["active_expeditions"][0]
    exp_id = expedition["id"]
    service_code = expedition["service_code"]

    service_sheet_url = f"{DISPATCH_URL}/expeditions/{exp_id}/service-sheet.pdf"
    manifest_url = f"{DISPATCH_URL}/expeditions/{exp_id}/passenger-manifest.pdf"

    forbidden_res = client.get(
        service_sheet_url,
        headers={HEADER_ORG: DEMO_ORG_SLUG, HEADER_ROLE: "driver"},
    )
    assert forbidden_res.status_code == 403

    cross_tenant_res = client.get(
        service_sheet_url,
        headers={HEADER_ORG: foreign_org_slug, HEADER_ROLE: "traffic_manager"},
    )
    assert cross_tenant_res.status_code == 404

    sheet_res = client.get(service_sheet_url, headers=headers)
    assert sheet_res.status_code == 200
    assert sheet_res.headers["content-type"] == "application/pdf"
    assert sheet_res.headers["cache-control"].startswith("no-store")
    assert service_code in sheet_res.headers["content-disposition"]
    assert sheet_res.content.startswith(b"%PDF-1.4")
    assert b"HOJA 1: PARTE DE SERVICIO EN CABINA" in sheet_res.content
    assert b"buswagen://hr-timesheets" in sheet_res.content
    assert sheet_res.content.rstrip().endswith(b"%%EOF")

    manifest_res = client.get(manifest_url, headers=headers)
    assert manifest_res.status_code == 200
    assert manifest_res.headers["content-type"] == "application/pdf"
    assert manifest_res.headers["cache-control"].startswith("no-store")
    assert manifest_res.content.startswith(b"%PDF-1.4")
    assert b"HOJA 2: HOJA DE PASAJE" in manifest_res.content
    assert rb"PROTECCION DE DATOS \(RGPD\)" in manifest_res.content

    logs = asyncio.run(_fetch_document_audit_logs(exp_id))
    actions = [entry.action for entry in logs if entry.request_id == trace_id]
    assert actions == [
        "document.service_sheet_exported",
        "document.passenger_manifest_exported",
    ]