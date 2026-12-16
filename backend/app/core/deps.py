import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.rbac import Permission, has_permission
from app.db.session import get_db
from app.models.organization import Organization
from app.models.user import UserRole

DbSession = Annotated[AsyncSession, Depends(get_db)]


@dataclass(frozen=True, slots=True)
class TenantContext:
    organization_id: uuid.UUID
    organization_slug: str
    organization_name: str
    is_demo: bool
    role: UserRole


def _parse_user_role(raw_role: str | None) -> UserRole:
    if raw_role is None or not raw_role.strip():
        return UserRole.TRAFFIC_MANAGER

    normalized = raw_role.strip().lower()
    try:
        return UserRole(normalized)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Rol operativo no válido: '{raw_role}'.",
        ) from exc


async def get_tenant_context(
    db: DbSession,
    x_org_slug: Annotated[str | None, Header(alias="X-Org-Slug")] = None,
    x_user_role: Annotated[str | None, Header(alias="X-User-Role")] = None,
) -> TenantContext:
    target_slug = (
        x_org_slug.strip().lower()
        if x_org_slug and x_org_slug.strip()
        else settings.DEMO_ORG_SLUG
    )

    result = await db.execute(
        select(Organization).where(
            Organization.slug == target_slug,
            Organization.is_active.is_(True),
        )
    )
    organization = result.scalar_one_or_none()

    if organization is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Organización no encontrada o inactiva: '{target_slug}'.",
        )

    if organization.is_demo and not settings.DEMO_MODE_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El entorno Sandbox Demo está deshabilitado.",
        )

    if not organization.is_demo and (
        x_user_role is None or not x_user_role.strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Se requiere cabecera X-User-Role para organizaciones productivas.",
        )

    role = _parse_user_role(x_user_role)

    return TenantContext(
        organization_id=organization.id,
        organization_slug=organization.slug,
        organization_name=organization.name,
        is_demo=organization.is_demo,
        role=role,
    )


CurrentTenant = Annotated[TenantContext, Depends(get_tenant_context)]


def require_permission(
    permission: Permission,
) -> Callable[[CurrentTenant], TenantContext]:
    def _verify_permission(ctx: CurrentTenant) -> TenantContext:
        if not has_permission(ctx.role, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    f"El rol '{ctx.role.value}' carece del permiso "
                    f"'{permission.value}'."
                ),
            )
        return ctx

    return _verify_permission


FleetReadTenant = Annotated[
    TenantContext,
    Depends(require_permission(Permission.FLEET_READ)),
]
FleetWriteTenant = Annotated[
    TenantContext,
    Depends(require_permission(Permission.FLEET_WRITE)),
]
DispatchReadTenant = Annotated[
    TenantContext,
    Depends(require_permission(Permission.DISPATCH_READ)),
]
DispatchPlanTenant = Annotated[
    TenantContext,
    Depends(require_permission(Permission.DISPATCH_PLAN)),
]
IncidentsResolveTenant = Annotated[
    TenantContext,
    Depends(require_permission(Permission.INCIDENTS_RESOLVE)),
]

TimesheetsValidateTenant = Annotated[
    TenantContext,
    Depends(require_permission(Permission.TIMESHEETS_VALIDATE)),
]