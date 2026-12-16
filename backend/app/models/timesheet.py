import uuid
from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import (
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class TimesheetStatus(StrEnum):
    DRAFT = "draft"
    VALIDATED = "validated"


class DriverTimesheetEntry(Base):
    __tablename__ = "driver_timesheet_entries"
    __table_args__ = (
        UniqueConstraint(
            "organization_id",
            "expedition_id",
            name="uq_timesheets_org_expedition",
        ),
        Index(
            "ix_timesheets_org_date",
            "organization_id",
            "service_date",
        ),
        Index(
            "ix_timesheets_org_driver_date",
            "organization_id",
            "driver_id",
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
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    expedition_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("daily_expeditions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    driver_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("drivers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    service_date: Mapped[date] = mapped_column(Date, nullable=False)
    planned_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    actual_start: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
    actual_end: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )
    actual_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    overtime_minutes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    night_minutes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    allowance_count: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
    )
    status: Mapped[TimesheetStatus] = mapped_column(
        SAEnum(TimesheetStatus, native_enum=False, length=24),
        nullable=False,
        default=TimesheetStatus.DRAFT,
    )
    notes: Mapped[str | None] = mapped_column(String(400), nullable=True)
    validated_by_role: Mapped[str | None] = mapped_column(
        String(32),
        nullable=True,
    )
    validated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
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
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )