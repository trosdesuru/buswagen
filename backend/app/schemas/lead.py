import uuid
from typing import Literal

from pydantic import BaseModel, Field, field_validator

FleetSizeBracket = Literal["1_10", "11_30", "31_75", "76_plus"]

OperationalPainPoint = Literal[
    "excel_planning",
    "paper_sheets",
    "last_minute_incidents",
    "hr_payroll_hours",
    "all_above",
]


class DemoLeadCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    company_name: str = Field(..., min_length=2, max_length=160)
    email: str = Field(
        ...,
        min_length=5,
        max_length=255,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    )
    phone: str | None = Field(default=None, max_length=40)
    fleet_size: FleetSizeBracket
    primary_pain: OperationalPainPoint

    @field_validator("full_name", "company_name")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("El campo debe contener al menos 2 caracteres válidos.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned if cleaned else None


class DemoAccessResponse(BaseModel):
    lead_id: uuid.UUID
    demo_org_slug: str
    demo_org_name: str
    default_role: str
    redirect_path: str