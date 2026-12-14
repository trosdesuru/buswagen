import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.dispatch import ExpeditionStatus
from app.models.incident import IncidentSeverity, IncidentStatus, IncidentType
from app.models.user import UserRole
from app.schemas.dispatch import DailyExpeditionRead
from app.schemas.fleet import DriverRead, VehicleRead

SHORT_TITLE_ERROR = "El título de la incidencia debe tener al menos 4 caracteres."


def _normalize_optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


class IncidentCreatePayload(BaseModel):
    expedition_id: uuid.UUID
    incident_type: IncidentType
    severity: IncidentSeverity = IncidentSeverity.MEDIUM
    title: str = Field(..., min_length=4, max_length=140)
    description: str | None = Field(default=None, max_length=500)
    mark_expedition_as_incident: bool = True

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 4:
            raise ValueError(SHORT_TITLE_ERROR)
        return cleaned

    @field_validator("description")
    @classmethod
    def normalize_description(cls, value: str | None) -> str | None:
        return _normalize_optional_text(value)


class IncidentResolvePayload(BaseModel):
    status: IncidentStatus = IncidentStatus.RESOLVED
    replacement_vehicle_id: uuid.UUID | None = None
    replacement_driver_id: uuid.UUID | None = None
    mark_original_vehicle_maintenance: bool = False
    mark_original_driver_on_leave: bool = False
    restore_expedition_status: ExpeditionStatus | None = None
    resolution_notes: str | None = Field(default=None, max_length=500)
    expected_version: int | None = Field(default=None, ge=1)

    @field_validator("resolution_notes")
    @classmethod
    def normalize_resolution_notes(cls, value: str | None) -> str | None:
        return _normalize_optional_text(value)

    @model_validator(mode="after")
    def validate_target_status(self) -> "IncidentResolvePayload":
        if self.status == IncidentStatus.OPEN:
            raise ValueError(
                "Para gestionar o resolver una incidencia debes indicar "
                "estado 'in_progress' o 'resolved'."
            )
        return self


class VehicleReliefCandidateRead(BaseModel):
    vehicle: VehicleRead
    same_depot: bool
    is_reserve: bool
    priority_score: int
    reason: str


class DriverReliefCandidateRead(BaseModel):
    driver: DriverRead
    is_available: bool
    monthly_minutes: int
    priority_score: int
    reason: str


class ReliefCandidatesResponse(BaseModel):
    incident_id: uuid.UUID
    expedition_id: uuid.UUID
    service_code: str
    target_depot: str
    vehicles: list[VehicleReliefCandidateRead]
    drivers: list[DriverReliefCandidateRead]


class OperationalIncidentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    expedition_id: uuid.UUID
    incident_type: IncidentType
    severity: IncidentSeverity
    status: IncidentStatus
    title: str
    description: str | None
    reported_by_role: str
    original_vehicle_id: uuid.UUID | None
    original_driver_id: uuid.UUID | None
    replacement_vehicle_id: uuid.UUID | None
    replacement_driver_id: uuid.UUID | None
    resolution_notes: str | None
    reported_at: datetime
    resolved_at: datetime | None
    version: int = 1
    expedition: DailyExpeditionRead
    original_vehicle: VehicleRead | None = None
    original_driver: DriverRead | None = None
    replacement_vehicle: VehicleRead | None = None
    replacement_driver: DriverRead | None = None


class IncidentsOverviewResponse(BaseModel):
    organization_slug: str
    organization_name: str
    active_role: UserRole
    open_count: int
    in_progress_count: int
    resolved_count: int
    incidents: list[OperationalIncidentRead]