import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.fleet import DriverStatus, VehicleStatus
from app.models.user import UserRole


class VehicleCreate(BaseModel):
    fleet_code: str = Field(..., min_length=2, max_length=32)
    plate_number: str = Field(..., min_length=4, max_length=24)
    model_name: str = Field(..., min_length=2, max_length=120)
    capacity: int = Field(default=55, ge=8, le=120)
    depot_name: str = Field(default="Cochera Central", min_length=2, max_length=80)
    status: VehicleStatus = VehicleStatus.ACTIVE

    @field_validator("fleet_code", "plate_number")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if len(cleaned) < 2:
            raise ValueError("El código identificativo no puede estar vacío.")
        return cleaned

    @field_validator("model_name", "depot_name")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("El texto debe contener al menos 2 caracteres válidos.")
        return cleaned


class VehicleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    fleet_code: str
    plate_number: str
    model_name: str
    capacity: int
    depot_name: str
    status: VehicleStatus
    created_at: datetime


class DriverCreate(BaseModel):
    employee_code: str = Field(..., min_length=2, max_length=32)
    full_name: str = Field(..., min_length=2, max_length=120)
    license_number: str = Field(..., min_length=4, max_length=40)
    phone: str | None = Field(default=None, max_length=40)
    status: DriverStatus = DriverStatus.AVAILABLE

    @field_validator("employee_code", "license_number")
    @classmethod
    def normalize_identifier(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if len(cleaned) < 2:
            raise ValueError("El identificador no puede estar vacío.")
        return cleaned

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("El nombre debe contener al menos 2 caracteres válidos.")
        return cleaned

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class DriverRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    employee_code: str
    full_name: str
    license_number: str
    phone: str | None
    status: DriverStatus
    created_at: datetime


class FleetOverviewResponse(BaseModel):
    organization_slug: str
    organization_name: str
    active_role: UserRole
    vehicles: list[VehicleRead]
    drivers: list[DriverRead]