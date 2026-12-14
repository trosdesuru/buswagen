import uuid
from datetime import date, datetime, time
from enum import StrEnum

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Time,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base

ORGANIZATIONS_ID_FK = "organizations.id"
ON_DELETE_CASCADE = "CASCADE"
ON_DELETE_SET_NULL = "SET NULL"


class ExpeditionStatus(StrEnum):
    UNASSIGNED = "unassigned"
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    INCIDENT = "incident"
    CANCELLED = "cancelled"


class RegularLine(Base):
    __tablename__ = "regular_lines"
    __table_args__ = (
        UniqueConstraint(
            "organization_id",
            "line_code",
            name="uq_regular_lines_org_code",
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
    line_code: Mapped[str] = mapped_column(String(24), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    origin: Mapped[str] = mapped_column(String(120), nullable=False)
    destination: Mapped[str] = mapped_column(String(120), nullable=False)
    default_depot: Mapped[str] = mapped_column(
        String(80),
        nullable=False,
        default="Cochera Central",
    )
    estimated_km: Mapped[float] = mapped_column(
        Float,
        nullable=False,
        default=0.0,
    )
    estimated_minutes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=60,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )


class LineScheduleTemplate(Base):
    __tablename__ = "line_schedule_templates"
    __table_args__ = (
        UniqueConstraint(
            "organization_id",
            "service_code",
            name="uq_templates_org_service_code",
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
    line_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("regular_lines.id", ondelete=ON_DELETE_CASCADE),
        nullable=False,
        index=True,
    )
    service_code: Mapped[str] = mapped_column(String(32), nullable=False)
    departure_time: Mapped[time] = mapped_column(Time, nullable=False)
    arrival_time: Mapped[time] = mapped_column(Time, nullable=False)
    weekdays: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default="1,2,3,4,5",
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )


class DailyExpedition(Base):
    __tablename__ = "daily_expeditions"
    __table_args__ = (
        UniqueConstraint(
            "organization_id",
            "service_date",
            "service_code",
            name="uq_expeditions_org_date_code",
        ),
        Index(
            "ix_daily_expeditions_org_date",
            "organization_id",
            "service_date",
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
    line_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("regular_lines.id", ondelete=ON_DELETE_CASCADE),
        nullable=False,
        index=True,
    )
    template_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("line_schedule_templates.id", ondelete=ON_DELETE_SET_NULL),
        nullable=True,
        index=True,
    )
    service_date: Mapped[date] = mapped_column(Date, nullable=False)
    service_code: Mapped[str] = mapped_column(String(32), nullable=False)
    planned_start: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
    planned_end: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
    vehicle_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("vehicles.id", ondelete=ON_DELETE_SET_NULL),
        nullable=True,
        index=True,
    )
    driver_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("drivers.id", ondelete=ON_DELETE_SET_NULL),
        nullable=True,
        index=True,
    )
    status: Mapped[ExpeditionStatus] = mapped_column(
        SAEnum(ExpeditionStatus, native_enum=False, length=24),
        nullable=False,
        default=ExpeditionStatus.UNASSIGNED,
    )
    notes: Mapped[str | None] = mapped_column(String(280), nullable=True)
    version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=1,
        server_default="1",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )