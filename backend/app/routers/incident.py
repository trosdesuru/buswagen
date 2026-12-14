import uuid
from datetime import date

from fastapi import APIRouter, HTTPException, status

from app.core.deps import (
    CurrentTenant,
    DbSession,
    DispatchReadTenant,
    IncidentsResolveTenant,
)
from app.models.incident import IncidentSeverity, IncidentStatus
from app.schemas.incident import (
    IncidentCreatePayload,
    IncidentResolvePayload,
    IncidentsOverviewResponse,
    OperationalIncidentRead,
    ReliefCandidatesResponse,
)
from app.services import incident_service
from app.services.incident_rules import IncidentRuleError

router = APIRouter(prefix="/api/v1/incidents", tags=["incidents"])


@router.get("/overview")
async def get_incidents_overview(
    db: DbSession,
    ctx: DispatchReadTenant,
    incident_status: IncidentStatus | None = None,
    severity: IncidentSeverity | None = None,
    service_date: date | None = None,
) -> IncidentsOverviewResponse:
    return await incident_service.get_incidents_overview(
        db,
        ctx,
        incident_status=incident_status,
        severity=severity,
        service_date=service_date,
    )


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_incident(
    payload: IncidentCreatePayload,
    db: DbSession,
    ctx: CurrentTenant,
) -> OperationalIncidentRead:
    try:
        return await incident_service.create_incident(db, ctx, payload)
    except IncidentRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.get("/{incident_id}/relief-candidates")
async def get_relief_candidates(
    incident_id: uuid.UUID,
    db: DbSession,
    ctx: DispatchReadTenant,
) -> ReliefCandidatesResponse:
    try:
        return await incident_service.get_relief_candidates(
            db,
            ctx,
            incident_id,
        )
    except IncidentRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.patch("/{incident_id}/resolve")
async def resolve_incident(
    incident_id: uuid.UUID,
    payload: IncidentResolvePayload,
    db: DbSession,
    ctx: IncidentsResolveTenant,
) -> OperationalIncidentRead:
    try:
        return await incident_service.resolve_incident(
            db,
            ctx,
            incident_id,
            payload,
        )
    except IncidentRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc