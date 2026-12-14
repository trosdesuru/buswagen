import uuid
from datetime import date

from fastapi import APIRouter, HTTPException, status

from app.core.deps import DbSession, DispatchPlanTenant, DispatchReadTenant
from app.schemas.dispatch import (
    DailyExpeditionRead,
    DispatchBoardResponse,
    ExpeditionAssignPayload,
    GenerateExpeditionsRequest,
    GenerateExpeditionsResponse,
    LineScheduleTemplateCreate,
    LineScheduleTemplateRead,
    RegularLineCreate,
    RegularLineRead,
)
from app.services import dispatch_service
from app.services.dispatch_rules import DispatchRuleError

router = APIRouter(prefix="/api/v1/dispatch", tags=["dispatch"])


@router.get("/lines")
async def list_regular_lines(
    db: DbSession,
    ctx: DispatchReadTenant,
    include_inactive: bool = False,
) -> list[RegularLineRead]:
    return await dispatch_service.list_regular_lines(
        db,
        ctx.organization_id,
        include_inactive=include_inactive,
    )


@router.post("/lines", status_code=status.HTTP_201_CREATED)
async def create_regular_line(
    payload: RegularLineCreate,
    db: DbSession,
    ctx: DispatchPlanTenant,
) -> RegularLineRead:
    try:
        return await dispatch_service.create_regular_line(
            db,
            ctx.organization_id,
            payload,
        )
    except DispatchRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.get("/lines/{line_id}/templates")
async def list_line_templates(
    line_id: uuid.UUID,
    db: DbSession,
    ctx: DispatchReadTenant,
    include_inactive: bool = False,
) -> list[LineScheduleTemplateRead]:
    try:
        return await dispatch_service.list_line_templates(
            db,
            ctx.organization_id,
            line_id,
            include_inactive=include_inactive,
        )
    except DispatchRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.post("/lines/{line_id}/templates", status_code=status.HTTP_201_CREATED)
async def create_line_template(
    line_id: uuid.UUID,
    payload: LineScheduleTemplateCreate,
    db: DbSession,
    ctx: DispatchPlanTenant,
) -> LineScheduleTemplateRead:
    try:
        return await dispatch_service.create_line_template(
            db,
            ctx.organization_id,
            line_id,
            payload,
        )
    except DispatchRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.post("/expeditions/generate")
async def generate_daily_expeditions(
    payload: GenerateExpeditionsRequest,
    db: DbSession,
    ctx: DispatchPlanTenant,
) -> GenerateExpeditionsResponse:
    return await dispatch_service.generate_daily_expeditions(
        db,
        ctx.organization_id,
        payload.service_date,
    )


@router.get("/expeditions")
async def list_daily_expeditions(
    db: DbSession,
    ctx: DispatchReadTenant,
    service_date: date | None = None,
) -> list[DailyExpeditionRead]:
    return await dispatch_service.list_daily_expeditions(
        db,
        ctx.organization_id,
        service_date=service_date,
    )


@router.patch("/expeditions/{expedition_id}/assign")
async def assign_expedition(
    expedition_id: uuid.UUID,
    payload: ExpeditionAssignPayload,
    db: DbSession,
    ctx: DispatchPlanTenant,
) -> DailyExpeditionRead:
    try:
        return await dispatch_service.assign_expedition(
            db,
            ctx,
            expedition_id,
            payload,
        )
    except DispatchRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.get("/board")
async def get_dispatch_board(
    db: DbSession,
    ctx: DispatchReadTenant,
    service_date: date | None = None,
) -> DispatchBoardResponse:
    return await dispatch_service.get_dispatch_board(
        db,
        ctx,
        service_date=service_date,
    )