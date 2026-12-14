"""initial schema for organizations, users, leads, fleet and dispatch

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-14 12:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TBL_ORGANIZATIONS = "organizations"
TBL_DEMO_LEADS = "demo_leads"
TBL_USERS = "users"
TBL_VEHICLES = "vehicles"
TBL_DRIVERS = "drivers"
TBL_REGULAR_LINES = "regular_lines"
TBL_TEMPLATES = "line_schedule_templates"
TBL_EXPEDITIONS = "daily_expeditions"

FK_ORGANIZATIONS_ID = "organizations.id"
FK_REGULAR_LINES_ID = "regular_lines.id"
ON_DELETE_CASCADE = "CASCADE"
ON_DELETE_SET_NULL = "SET NULL"

COL_ORG_ID = "organization_id"
COL_LINE_ID = "line_id"
COL_CREATED_AT = "created_at"
NOW_SQL = "now()"


def _create_core_tables() -> None:
    op.create_table(
        TBL_ORGANIZATIONS,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("slug", sa.String(length=80), nullable=False),
        sa.Column("tax_id", sa.String(length=32), nullable=True),
        sa.Column("is_demo", sa.Boolean(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            COL_CREATED_AT,
            sa.DateTime(timezone=True),
            server_default=sa.text(NOW_SQL),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_organizations_slug", TBL_ORGANIZATIONS, ["slug"], unique=True)

    op.create_table(
        TBL_DEMO_LEADS,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("company_name", sa.String(length=160), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("phone", sa.String(length=40), nullable=True),
        sa.Column("fleet_size", sa.String(length=32), nullable=False),
        sa.Column("primary_pain", sa.String(length=64), nullable=False),
        sa.Column(
            COL_CREATED_AT,
            sa.DateTime(timezone=True),
            server_default=sa.text(NOW_SQL),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_demo_leads_email", TBL_DEMO_LEADS, ["email"], unique=False)

    op.create_table(
        TBL_USERS,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(COL_ORG_ID, sa.Uuid(), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column(
            "role",
            sa.Enum(
                "ADMIN",
                "TRAFFIC_MANAGER",
                "INSPECTOR",
                "SUB_INSPECTOR",
                "HR_FINANCE",
                "DRIVER",
                name="userrole",
                native_enum=False,
                length=32,
            ),
            nullable=False,
        ),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            COL_CREATED_AT,
            sa.DateTime(timezone=True),
            server_default=sa.text(NOW_SQL),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            [COL_ORG_ID],
            [FK_ORGANIZATIONS_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(COL_ORG_ID, "email", name="uq_users_org_email"),
    )
    op.create_index("ix_users_email", TBL_USERS, ["email"], unique=False)
    op.create_index("ix_users_organization_id", TBL_USERS, [COL_ORG_ID], unique=False)


def _create_fleet_tables() -> None:
    op.create_table(
        TBL_VEHICLES,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(COL_ORG_ID, sa.Uuid(), nullable=False),
        sa.Column("fleet_code", sa.String(length=32), nullable=False),
        sa.Column("plate_number", sa.String(length=24), nullable=False),
        sa.Column("model_name", sa.String(length=120), nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("depot_name", sa.String(length=80), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "ACTIVE",
                "MAINTENANCE",
                "RESERVE",
                "INACTIVE",
                name="vehiclestatus",
                native_enum=False,
                length=24,
            ),
            nullable=False,
        ),
        sa.Column(
            COL_CREATED_AT,
            sa.DateTime(timezone=True),
            server_default=sa.text(NOW_SQL),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            [COL_ORG_ID],
            [FK_ORGANIZATIONS_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            COL_ORG_ID,
            "plate_number",
            name="uq_vehicles_org_plate",
        ),
    )
    op.create_index(
        "ix_vehicles_organization_id",
        TBL_VEHICLES,
        [COL_ORG_ID],
        unique=False,
    )

    op.create_table(
        TBL_DRIVERS,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(COL_ORG_ID, sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=True),
        sa.Column("employee_code", sa.String(length=32), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("license_number", sa.String(length=40), nullable=False),
        sa.Column("phone", sa.String(length=40), nullable=True),
        sa.Column(
            "status",
            sa.Enum(
                "AVAILABLE",
                "ON_DUTY",
                "REST",
                "ON_LEAVE",
                "INACTIVE",
                name="driverstatus",
                native_enum=False,
                length=24,
            ),
            nullable=False,
        ),
        sa.Column(
            COL_CREATED_AT,
            sa.DateTime(timezone=True),
            server_default=sa.text(NOW_SQL),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            [COL_ORG_ID],
            [FK_ORGANIZATIONS_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            ondelete=ON_DELETE_SET_NULL,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            COL_ORG_ID,
            "employee_code",
            name="uq_drivers_org_employee_code",
        ),
    )
    op.create_index(
        "ix_drivers_organization_id",
        TBL_DRIVERS,
        [COL_ORG_ID],
        unique=False,
    )
    op.create_index("ix_drivers_user_id", TBL_DRIVERS, ["user_id"], unique=False)


def _create_dispatch_tables() -> None:
    op.create_table(
        TBL_REGULAR_LINES,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(COL_ORG_ID, sa.Uuid(), nullable=False),
        sa.Column("line_code", sa.String(length=24), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("origin", sa.String(length=120), nullable=False),
        sa.Column("destination", sa.String(length=120), nullable=False),
        sa.Column("default_depot", sa.String(length=80), nullable=False),
        sa.Column("estimated_km", sa.Float(), nullable=False),
        sa.Column("estimated_minutes", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            COL_CREATED_AT,
            sa.DateTime(timezone=True),
            server_default=sa.text(NOW_SQL),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            [COL_ORG_ID],
            [FK_ORGANIZATIONS_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            COL_ORG_ID,
            "line_code",
            name="uq_regular_lines_org_code",
        ),
    )
    op.create_index(
        "ix_regular_lines_organization_id",
        TBL_REGULAR_LINES,
        [COL_ORG_ID],
        unique=False,
    )

    op.create_table(
        TBL_TEMPLATES,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(COL_ORG_ID, sa.Uuid(), nullable=False),
        sa.Column(COL_LINE_ID, sa.Uuid(), nullable=False),
        sa.Column("service_code", sa.String(length=32), nullable=False),
        sa.Column("departure_time", sa.Time(), nullable=False),
        sa.Column("arrival_time", sa.Time(), nullable=False),
        sa.Column("weekdays", sa.String(length=16), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            COL_CREATED_AT,
            sa.DateTime(timezone=True),
            server_default=sa.text(NOW_SQL),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            [COL_LINE_ID],
            [FK_REGULAR_LINES_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.ForeignKeyConstraint(
            [COL_ORG_ID],
            [FK_ORGANIZATIONS_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            COL_ORG_ID,
            "service_code",
            name="uq_templates_org_service_code",
        ),
    )
    op.create_index(
        "ix_line_schedule_templates_line_id",
        TBL_TEMPLATES,
        [COL_LINE_ID],
        unique=False,
    )
    op.create_index(
        "ix_line_schedule_templates_organization_id",
        TBL_TEMPLATES,
        [COL_ORG_ID],
        unique=False,
    )

    op.create_table(
        TBL_EXPEDITIONS,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column(COL_ORG_ID, sa.Uuid(), nullable=False),
        sa.Column(COL_LINE_ID, sa.Uuid(), nullable=False),
        sa.Column("template_id", sa.Uuid(), nullable=True),
        sa.Column("service_date", sa.Date(), nullable=False),
        sa.Column("service_code", sa.String(length=32), nullable=False),
        sa.Column("planned_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("planned_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("vehicle_id", sa.Uuid(), nullable=True),
        sa.Column("driver_id", sa.Uuid(), nullable=True),
        sa.Column(
            "status",
            sa.Enum(
                "UNASSIGNED",
                "SCHEDULED",
                "IN_PROGRESS",
                "COMPLETED",
                "INCIDENT",
                "CANCELLED",
                name="expeditionstatus",
                native_enum=False,
                length=24,
            ),
            nullable=False,
        ),
        sa.Column("notes", sa.String(length=280), nullable=True),
        sa.Column(
            COL_CREATED_AT,
            sa.DateTime(timezone=True),
            server_default=sa.text(NOW_SQL),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["driver_id"],
            ["drivers.id"],
            ondelete=ON_DELETE_SET_NULL,
        ),
        sa.ForeignKeyConstraint(
            [COL_LINE_ID],
            [FK_REGULAR_LINES_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.ForeignKeyConstraint(
            [COL_ORG_ID],
            [FK_ORGANIZATIONS_ID],
            ondelete=ON_DELETE_CASCADE,
        ),
        sa.ForeignKeyConstraint(
            ["template_id"],
            ["line_schedule_templates.id"],
            ondelete=ON_DELETE_SET_NULL,
        ),
        sa.ForeignKeyConstraint(
            ["vehicle_id"],
            ["vehicles.id"],
            ondelete=ON_DELETE_SET_NULL,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            COL_ORG_ID,
            "service_date",
            "service_code",
            name="uq_expeditions_org_date_code",
        ),
    )
    op.create_index(
        "ix_daily_expeditions_driver_id",
        TBL_EXPEDITIONS,
        ["driver_id"],
        unique=False,
    )
    op.create_index(
        "ix_daily_expeditions_line_id",
        TBL_EXPEDITIONS,
        [COL_LINE_ID],
        unique=False,
    )
    op.create_index(
        "ix_daily_expeditions_org_date",
        TBL_EXPEDITIONS,
        [COL_ORG_ID, "service_date"],
        unique=False,
    )
    op.create_index(
        "ix_daily_expeditions_organization_id",
        TBL_EXPEDITIONS,
        [COL_ORG_ID],
        unique=False,
    )
    op.create_index(
        "ix_daily_expeditions_template_id",
        TBL_EXPEDITIONS,
        ["template_id"],
        unique=False,
    )
    op.create_index(
        "ix_daily_expeditions_vehicle_id",
        TBL_EXPEDITIONS,
        ["vehicle_id"],
        unique=False,
    )


def upgrade() -> None:
    _create_core_tables()
    _create_fleet_tables()
    _create_dispatch_tables()


def downgrade() -> None:
    op.drop_index("ix_daily_expeditions_vehicle_id", table_name=TBL_EXPEDITIONS)
    op.drop_index("ix_daily_expeditions_template_id", table_name=TBL_EXPEDITIONS)
    op.drop_index("ix_daily_expeditions_organization_id", table_name=TBL_EXPEDITIONS)
    op.drop_index("ix_daily_expeditions_org_date", table_name=TBL_EXPEDITIONS)
    op.drop_index("ix_daily_expeditions_line_id", table_name=TBL_EXPEDITIONS)
    op.drop_index("ix_daily_expeditions_driver_id", table_name=TBL_EXPEDITIONS)
    op.drop_table(TBL_EXPEDITIONS)

    op.drop_index("ix_line_schedule_templates_organization_id", table_name=TBL_TEMPLATES)
    op.drop_index("ix_line_schedule_templates_line_id", table_name=TBL_TEMPLATES)
    op.drop_table(TBL_TEMPLATES)

    op.drop_index("ix_regular_lines_organization_id", table_name=TBL_REGULAR_LINES)
    op.drop_table(TBL_REGULAR_LINES)

    op.drop_index("ix_drivers_user_id", table_name=TBL_DRIVERS)
    op.drop_index("ix_drivers_organization_id", table_name=TBL_DRIVERS)
    op.drop_table(TBL_DRIVERS)

    op.drop_index("ix_vehicles_organization_id", table_name=TBL_VEHICLES)
    op.drop_table(TBL_VEHICLES)

    op.drop_index("ix_users_organization_id", table_name=TBL_USERS)
    op.drop_index("ix_users_email", table_name=TBL_USERS)
    op.drop_table(TBL_USERS)

    op.drop_index("ix_demo_leads_email", table_name=TBL_DEMO_LEADS)
    op.drop_table(TBL_DEMO_LEADS)

    op.drop_index("ix_organizations_slug", table_name=TBL_ORGANIZATIONS)
    op.drop_table(TBL_ORGANIZATIONS)