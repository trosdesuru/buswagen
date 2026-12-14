"""add audit_logs table and optimistic lock version to daily_expeditions

Revision ID: 0002_audit_and_optimistic_lock
Revises: 0001_initial_schema
Create Date: 2026-12-14 14:00:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0002_audit_and_optimistic_lock"
down_revision: str | Sequence[str] | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TBL_AUDIT_LOGS = "audit_logs"
TBL_EXPEDITIONS = "daily_expeditions"


def upgrade() -> None:
    op.create_table(
        TBL_AUDIT_LOGS,
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("actor_role", sa.String(length=32), nullable=False),
        sa.Column("action", sa.String(length=64), nullable=False),
        sa.Column("entity_type", sa.String(length=48), nullable=False),
        sa.Column("entity_id", sa.String(length=64), nullable=False),
        sa.Column("request_id", sa.String(length=64), nullable=True),
        sa.Column("changes", sa.JSON(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["organization_id"],
            ["organizations.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_audit_logs_organization_id",
        TBL_AUDIT_LOGS,
        ["organization_id"],
        unique=False,
    )
    op.create_index(
        "ix_audit_logs_request_id",
        TBL_AUDIT_LOGS,
        ["request_id"],
        unique=False,
    )
    op.create_index(
        "ix_audit_logs_org_created",
        TBL_AUDIT_LOGS,
        ["organization_id", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_audit_logs_entity",
        TBL_AUDIT_LOGS,
        ["organization_id", "entity_type", "entity_id"],
        unique=False,
    )

    op.add_column(
        TBL_EXPEDITIONS,
        sa.Column(
            "version",
            sa.Integer(),
            server_default=sa.text("1"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column(TBL_EXPEDITIONS, "version")

    op.drop_index("ix_audit_logs_entity", table_name=TBL_AUDIT_LOGS)
    op.drop_index("ix_audit_logs_org_created", table_name=TBL_AUDIT_LOGS)
    op.drop_index("ix_audit_logs_request_id", table_name=TBL_AUDIT_LOGS)
    op.drop_index("ix_audit_logs_organization_id", table_name=TBL_AUDIT_LOGS)
    op.drop_table(TBL_AUDIT_LOGS)