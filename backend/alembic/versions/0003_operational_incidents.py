"""add operational_incidents table for live incident management and hot-swap relief

Revision ID: 0003_operational_incidents
Revises: 0002_audit_and_optimistic_lock
Create Date: 2026-12-14 18:30:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0003_operational_incidents"
down_revision: str | Sequence[str] | None = "0002_audit_and_optimistic_lock"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TBL_INCIDENTS = "operational_incidents"
FK_ORGANIZATIONS_ID = "organizations.id"
FK_EXPEDITIONS_ID = "daily_expeditions.id"
FK_VEHICLES_ID = "vehicles.id"
FK_DRIVERS_ID = "drivers.id"
ON_DELETE_CASCADE = "CASCADE"
ON_DELETE_SET_NULL = "SET NULL"


def upgrade() -> None:
    op.create_table(
        TBL_INCIDENTS,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("expedition_id", sa.Uuid(), nullable=False),
        sa.Column(
            "incident_type",
            sa.Enum(
                "BREAKDOWN",
                "DELAY",
                "DRIVER_ABSENCE",
                "ACCIDENT",
                "ROUTE_CUT",
                name="incidenttype",
                native_enum=False,
                length=24,
            ),
            nullable=False,
        ),
        sa.Column(
            "severity",
            sa.Enum(
                "LOW",
                "MEDIUM",
                "HIGH",
                "CRITICAL",
                name="incidentseverity",
                native_enum=False,
                length=16,
            ),
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.Enum(
                "OPEN",
                "IN_PROGRESS",
                "RESOLVED",
                name="incidentstatus",
                native_enum=False,
                length=24,
            ),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=140), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=True),
        sa.Column("reported_by_role", sa.String(length=32), nullable=False),
        sa.Column("original_vehicle_id", sa.Uuid(), nullable=True),
        sa.Column("original_driver_id", sa.Uuid(), nullable=True),
        sa.Column("replacement_vehicle_id", sa.Uuid(), nullable=True),
        sa.Column("replacement_driver_id", sa.Uuid(), nullable=True),
        sa.Column("resolution_notes", sa.String(length=500), nullable=True),
        sa.Column(
            "reported_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "version",
            sa.Integer(),
            server_default=sa.text("1"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["expedition_id"],
            [FK_EXPEDITIONS_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            [FK_ORGANIZATIONS_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.ForeignKeyConstraint(
            ["original_driver_id"],
            [FK_DRIVERS_ID],
            ondelete=ON_DELETE_SET_NULL,
        ),
        sa.ForeignKeyConstraint(
            ["original_vehicle_id"],
            [FK_VEHICLES_ID],
            ondelete=ON_DELETE_SET_NULL,
        ),
        sa.ForeignKeyConstraint(
            ["replacement_driver_id"],
            [FK_DRIVERS_ID],
            ondelete=ON_DELETE_SET_NULL,
        ),
        sa.ForeignKeyConstraint(
            ["replacement_vehicle_id"],
            [FK_VEHICLES_ID],
            ondelete=ON_DELETE_SET_NULL,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_operational_incidents_expedition_id",
        TBL_INCIDENTS,
        ["expedition_id"],
        unique=False,
    )
    op.create_index(
        "ix_operational_incidents_org_reported",
        TBL_INCIDENTS,
        ["organization_id", "reported_at"],
        unique=False,
    )
    op.create_index(
        "ix_operational_incidents_org_status",
        TBL_INCIDENTS,
        ["organization_id", "status"],
        unique=False,
    )
    op.create_index(
        "ix_operational_incidents_organization_id",
        TBL_INCIDENTS,
        ["organization_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_operational_incidents_organization_id",
        table_name=TBL_INCIDENTS,
    )
    op.drop_index(
        "ix_operational_incidents_org_status",
        table_name=TBL_INCIDENTS,
    )
    op.drop_index(
        "ix_operational_incidents_org_reported",
        table_name=TBL_INCIDENTS,
    )
    op.drop_index(
        "ix_operational_incidents_expedition_id",
        table_name=TBL_INCIDENTS,
    )
    op.drop_table(TBL_INCIDENTS)