"""add driver_timesheet_entries table for HR time tracking and payroll export

Revision ID: 0004_driver_timesheets
Revises: 0003_operational_incidents
Create Date: 2026-12-16 12:30:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0004_driver_timesheets"
down_revision: str | Sequence[str] | None = "0003_operational_incidents"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TBL_TIMESHEETS = "driver_timesheet_entries"
ON_DELETE_CASCADE = "CASCADE"


def upgrade() -> None:
    op.create_table(
        TBL_TIMESHEETS,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("expedition_id", sa.Uuid(), nullable=False),
        sa.Column("driver_id", sa.Uuid(), nullable=False),
        sa.Column("service_date", sa.Date(), nullable=False),
        sa.Column("planned_minutes", sa.Integer(), nullable=False),
        sa.Column("actual_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("actual_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("actual_minutes", sa.Integer(), nullable=False),
        sa.Column("overtime_minutes", sa.Integer(), nullable=False),
        sa.Column("night_minutes", sa.Integer(), nullable=False),
        sa.Column("allowance_count", sa.Integer(), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "DRAFT",
                "VALIDATED",
                name="timesheetstatus",
                native_enum=False,
                length=24,
            ),
            nullable=False,
        ),
        sa.Column("notes", sa.String(length=400), nullable=True),
        sa.Column("validated_by_role", sa.String(length=32), nullable=True),
        sa.Column("validated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "version",
            sa.Integer(),
            server_default=sa.text("1"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["driver_id"],
            ["drivers.id"],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.ForeignKeyConstraint(
            ["expedition_id"],
            ["daily_expeditions.id"],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            ["organizations.id"],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "organization_id",
            "expedition_id",
            name="uq_timesheets_org_expedition",
        ),
    )
    op.create_index(
        "ix_timesheets_org_date",
        TBL_TIMESHEETS,
        ["organization_id", "service_date"],
        unique=False,
    )
    op.create_index(
        "ix_timesheets_org_driver_date",
        TBL_TIMESHEETS,
        ["organization_id", "driver_id", "service_date"],
        unique=False,
    )
    op.create_index(
        "ix_driver_timesheet_entries_driver_id",
        TBL_TIMESHEETS,
        ["driver_id"],
        unique=False,
    )
    op.create_index(
        "ix_driver_timesheet_entries_expedition_id",
        TBL_TIMESHEETS,
        ["expedition_id"],
        unique=False,
    )
    op.create_index(
        "ix_driver_timesheet_entries_organization_id",
        TBL_TIMESHEETS,
        ["organization_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_driver_timesheet_entries_organization_id",
        table_name=TBL_TIMESHEETS,
    )
    op.drop_index(
        "ix_driver_timesheet_entries_expedition_id",
        table_name=TBL_TIMESHEETS,
    )
    op.drop_index(
        "ix_driver_timesheet_entries_driver_id",
        table_name=TBL_TIMESHEETS,
    )
    op.drop_index("ix_timesheets_org_driver_date", table_name=TBL_TIMESHEETS)
    op.drop_index("ix_timesheets_org_date", table_name=TBL_TIMESHEETS)
    op.drop_table(TBL_TIMESHEETS)