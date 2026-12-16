import uuid
from datetime import UTC, date, datetime

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from app.core.deps import DbSession, TimesheetsValidateTenant
from app.schemas.timesheet import (
    DriverTimesheetEntryRead,
    TimesheetsOverviewResponse,
    TimesheetUpsertPayload,
    TimesheetValidatePayload,
)
from app.services import timesheet_service
from app.services.timesheet_service import TimesheetRuleError

router = APIRouter(prefix="/api/v1/timesheets", tags=["timesheets"])


@router.get("/overview")
async def get_timesheets_overview(
    db: DbSession,
    ctx: TimesheetsValidateTenant,
    service_date: date | None = None,
) -> TimesheetsOverviewResponse:
    return await timesheet_service.get_timesheets_overview(
        db,
        ctx,
        service_date=service_date,
    )


@router.post("/entries")
async def upsert_timesheet_entry(
    payload: TimesheetUpsertPayload,
    db: DbSession,
    ctx: TimesheetsValidateTenant,
) -> DriverTimesheetEntryRead:
    try:
        return await timesheet_service.upsert_timesheet_entry(
            db,
            ctx,
            payload,
        )
    except TimesheetRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.patch("/entries/{entry_id}/validate")
async def validate_timesheet_entry(
    entry_id: uuid.UUID,
    payload: TimesheetValidatePayload,
    db: DbSession,
    ctx: TimesheetsValidateTenant,
) -> DriverTimesheetEntryRead:
    try:
        return await timesheet_service.validate_timesheet_entry(
            db,
            ctx,
            entry_id,
            payload,
        )
    except TimesheetRuleError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc


@router.get("/export.csv")
async def export_timesheets_csv(
    db: DbSession,
    ctx: TimesheetsValidateTenant,
    service_date: date | None = None,
    validated_only: bool = False,
) -> Response:
    csv_payload = await timesheet_service.export_timesheets_csv(
        db,
        ctx,
        service_date=service_date,
        validated_only=validated_only,
    )
    target_date = service_date or datetime.now(UTC).date()
    filename = f"buswagen-nomina-{target_date.isoformat()}.csv"

    return Response(
        content=csv_payload,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )