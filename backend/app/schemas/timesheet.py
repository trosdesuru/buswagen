import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.timesheet import TimesheetStatus
from app.models.user import UserRole
from app.schemas.dispatch import DailyExpeditionRead

MAX_SHIFT_MINUTES = 24 * 60


def _clean_optional_notes(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


class TimesheetUpsertPayload(BaseModel):
    expedition_id: uuid.UUID
    actual_start: datetime
    actual_end: datetime
    night_minutes: int | None = Field(default=None, ge=0, le=MAX_SHIFT_MINUTES)
    allowance_count: int = Field(default=0, ge=0, le=4)
    notes: str | None = Field(default=None, max_length=400)
    validate_immediately: bool = False
    expected_version: int | None = Field(default=None, ge=1)

    @field_validator("notes")
    @classmethod
    def normalize_notes(cls, value: str | None) -> str | None:
        return _clean_optional_notes(value)

    @model_validator(mode="after")
    def validate_time_window(self) -> "TimesheetUpsertPayload":
        if self.actual_end <= self.actual_start:
            raise ValueError(
                "La hora real de llegada debe ser posterior a la hora real de salida."
            )
        elapsed_minutes = int(
            (self.actual_end - self.actual_start).total_seconds() // 60
        )
        if elapsed_minutes > MAX_SHIFT_MINUTES:
            raise ValueError(
                "Un parte de servicio individual no puede superar las 24 horas."
            )
        return self


class TimesheetValidatePayload(BaseModel):
    notes: str | None = Field(default=None, max_length=400)
    expected_version: int | None = Field(default=None, ge=1)

    @field_validator("notes")
    @classmethod
    def normalize_notes(cls, value: str | None) -> str | None:
        return _clean_optional_notes(value)


class DriverTimesheetEntryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    expedition_id: uuid.UUID
    driver_id: uuid.UUID
    service_date: date
    service_code: str
    line_code: str
    line_name: str
    driver_code: str
    driver_name: str
    vehicle_code: str | None = None
    planned_start: datetime
    planned_end: datetime
    planned_minutes: int
    actual_start: datetime
    actual_end: datetime
    actual_minutes: int
    overtime_minutes: int
    night_minutes: int
    allowance_count: int
    status: TimesheetStatus
    notes: str | None
    validated_by_role: str | None
    validated_at: datetime | None
    version: int
    created_at: datetime
    updated_at: datetime


class TimesheetsOverviewResponse(BaseModel):
    organization_slug: str
    organization_name: str
    active_role: UserRole
    service_date: date
    entries_count: int
    validated_count: int
    pending_expeditions_count: int
    total_overtime_minutes: int
    total_night_minutes: int
    total_allowances: int
    entries: list[DriverTimesheetEntryRead]
    unrecorded_expeditions: list[DailyExpeditionRead]