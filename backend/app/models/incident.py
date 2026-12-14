import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Uuid,
    func,
)
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base

ORGANIZATIONS_ID_FK = "organizations.id"
EXPEDITIONS_ID_FK = "daily_expeditions.id"
VEHICLES_ID_FK = "vehicles.id"
DRIVERS_ID_FK = "drivers.id"
ON_DELETE_CASCADE = "CASCADE"
ON_DELETE_SET_NULL = "SET NULL"


class IncidentType(StrEnum):
    BREAKDOWN = "breakdown"
    DELAY = "delay"
    DRIVER_ABSENCE = "driver_absence"
    ACCIDENT = "accident"
    ROUTE_CUT = "route_cut"


class IncidentSeverity(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class IncidentStatus(StrEnum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"


class OperationalIncident(Base):
    __tablename__ = "operational_incidents"
    __table_args__ = (
        Index(
            "ix_operational_incidents_org_status",
            "organization_id",
            "status",
        ),
        Index(
            "ix_operational_incidents_org_reported",
            "organization_id",
            "reported_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    organization_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(ORGANIZATIONS_ID_FK, ondelete=ON_DELETE_CASCADE),
        nullable=False,
        index=True,
    )
    expedition_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(EXPEDITIONS_ID_FK, ondelete=ON_DELETE_CASCADE),
        nullable=False,
        index=True,
    )
    incident_type: Mapped[IncidentType] = mapped_column(
        SAEnum(IncidentType, native_enum=False, length=24),
        nullable=False,
    )
    severity: Mapped[IncidentSeverity] = mapped_column(
        SAEnum(IncidentSeverity, native_enum=False, length=16),
        nullable=False,
        default=IncidentSeverity.MEDIUM,
    )
    status: Mapped[IncidentStatus] = mapped_column(
        SAEnum(IncidentStatus, native_enum=False, length=24),
        nullable=False,
        default=IncidentStatus.OPEN,
    )
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reported_by_role: Mapped[str] = mapped_column(String(32), nullable=False)
    original_vehicle_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(VEHICLES_ID_FK, ondelete=ON_DELETE_SET_NULL),
        nullable=True,
    )
    original_driver_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(DRIVERS_ID_FK, ondelete=ON_DELETE_SET_NULL),
        nullable=True,
    )
    replacement_vehicle_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(VEHICLES_ID_FK, ondelete=ON_DELETE_SET_NULL),
        nullable=True,
    )
    replacement_driver_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey(DRIVERS_ID_FK, ondelete=ON_DELETE_SET_NULL),
        nullable=True,
    )
    resolution_notes: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )
    reported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=1,
        server_default="1",
    )