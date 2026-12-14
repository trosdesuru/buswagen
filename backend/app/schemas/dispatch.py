import uuid
from datetime import date, datetime, time

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.dispatch import ExpeditionStatus
from app.models.user import UserRole
from app.schemas.fleet import DriverRead, VehicleRead

EMPTY_CODE_ERROR = "El código identificativo no puede estar vacío."
SHORT_TEXT_ERROR = "El texto debe contener al menos 2 caracteres válidos."
VALID_WEEKDAYS = frozenset({"1", "2", "3", "4", "5", "6", "7"})


class RegularLineCreate(BaseModel):
    line_code: str = Field(..., min_length=2, max_length=24)
    name: str = Field(..., min_length=2, max_length=120)
    origin: str = Field(..., min_length=2, max_length=120)
    destination: str = Field(..., min_length=2, max_length=120)
    default_depot: str = Field(
        default="Cochera Central",
        min_length=2,
        max_length=80,
    )
    estimated_km: float = Field(default=0.0, ge=0.0, le=2000.0)
    estimated_minutes: int = Field(default=60, ge=5, le=1440)
    is_active: bool = True

    @field_validator("line_code")
    @classmethod
    def normalize_line_code(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if len(cleaned) < 2:
            raise ValueError(EMPTY_CODE_ERROR)
        return cleaned

    @field_validator("name", "origin", "destination", "default_depot")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError(SHORT_TEXT_ERROR)
        return cleaned


class RegularLineRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    line_code: str
    name: str
    origin: str
    destination: str
    default_depot: str
    estimated_km: float
    estimated_minutes: int
    is_active: bool
    created_at: datetime


class LineScheduleTemplateCreate(BaseModel):
    service_code: str = Field(..., min_length=2, max_length=32)
    departure_time: time
    arrival_time: time
    weekdays: str = Field(default="1,2,3,4,5", min_length=1, max_length=16)
    is_active: bool = True

    @field_validator("service_code")
    @classmethod
    def normalize_service_code(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if len(cleaned) < 2:
            raise ValueError(EMPTY_CODE_ERROR)
        return cleaned

    @field_validator("weekdays")
    @classmethod
    def normalize_weekdays(cls, value: str) -> str:
        raw_tokens = [token.strip() for token in value.split(",") if token.strip()]
        if not raw_tokens or any(token not in VALID_WEEKDAYS for token in raw_tokens):
            raise ValueError(
                "Los días deben indicarse como lista separada por comas entre 1 y 7."
            )
        ordered_unique = sorted(set(raw_tokens), key=int)
        return ",".join(ordered_unique)

    @model_validator(mode="after")
    def validate_schedule_bounds(self) -> "LineScheduleTemplateCreate":
        if self.departure_time == self.arrival_time:
            raise ValueError(
                "La hora de llegada no puede coincidir con la hora de salida."
            )
        return self


class LineScheduleTemplateRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    line_id: uuid.UUID
    service_code: str
    departure_time: time
    arrival_time: time
    weekdays: str
    is_active: bool
    created_at: datetime


class GenerateExpeditionsRequest(BaseModel):
    service_date: date


class ExpeditionAssignPayload(BaseModel):
    vehicle_id: uuid.UUID | None = None
    driver_id: uuid.UUID | None = None
    status: ExpeditionStatus | None = None
    notes: str | None = Field(default=None, max_length=280)
    expected_version: int | None = Field(default=None, ge=1)

    @field_validator("notes")
    @classmethod
    def normalize_notes(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class DailyExpeditionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    line_id: uuid.UUID
    template_id: uuid.UUID | None
    service_date: date
    service_code: str
    planned_start: datetime
    planned_end: datetime
    duration_minutes: int
    vehicle_id: uuid.UUID | None
    driver_id: uuid.UUID | None
    status: ExpeditionStatus
    notes: str | None
    version: int = 1
    created_at: datetime
    line: RegularLineRead
    vehicle: VehicleRead | None = None
    driver: DriverRead | None = None


class GenerateExpeditionsResponse(BaseModel):
    service_date: date
    created_count: int
    skipped_count: int
    expeditions: list[DailyExpeditionRead]


class DispatchDriverBoardRow(BaseModel):
    driver: DriverRead
    monthly_minutes: int
    monthly_hours_target: int
    monthly_hours_percent: int
    active_expeditions: list[DailyExpeditionRead]
    upcoming_expeditions: list[DailyExpeditionRead]


class DispatchBoardResponse(BaseModel):
    organization_slug: str
    organization_name: str
    active_role: UserRole
    service_date: date
    drivers_count: int
    available_drivers_count: int
    active_vehicles_count: int
    total_vehicles_count: int
    drivers: list[DispatchDriverBoardRow]
    unassigned_expeditions: list[DailyExpeditionRead]
    vehicles: list[VehicleRead]