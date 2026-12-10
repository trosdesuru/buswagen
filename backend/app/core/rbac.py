from enum import StrEnum

from app.models.user import UserRole


class Permission(StrEnum):
    ORG_MANAGE = "org:manage"
    USERS_MANAGE = "users:manage"
    FLEET_READ = "fleet:read"
    FLEET_WRITE = "fleet:write"
    DISPATCH_READ = "dispatch:read"
    DISPATCH_PLAN = "dispatch:plan"
    INCIDENTS_RESOLVE = "incidents:resolve"
    TIMESHEETS_VALIDATE = "timesheets:validate"
    FINANCE_CLOSE = "finance:close"
    DRIVER_SHEET_READ = "driver_sheet:read"


ROLE_PERMISSIONS: dict[UserRole, frozenset[Permission]] = {
    UserRole.ADMIN: frozenset(Permission),
    UserRole.TRAFFIC_MANAGER: frozenset(
        {
            Permission.FLEET_READ,
            Permission.FLEET_WRITE,
            Permission.DISPATCH_READ,
            Permission.DISPATCH_PLAN,
            Permission.INCIDENTS_RESOLVE,
        }
    ),
    UserRole.INSPECTOR: frozenset(
        {
            Permission.FLEET_READ,
            Permission.DISPATCH_READ,
            Permission.INCIDENTS_RESOLVE,
        }
    ),
    UserRole.SUB_INSPECTOR: frozenset(
        {
            Permission.FLEET_READ,
            Permission.DISPATCH_READ,
            Permission.TIMESHEETS_VALIDATE,
        }
    ),
    UserRole.HR_FINANCE: frozenset(
        {
            Permission.FLEET_READ,
            Permission.DISPATCH_READ,
            Permission.TIMESHEETS_VALIDATE,
            Permission.FINANCE_CLOSE,
        }
    ),
    UserRole.DRIVER: frozenset(
        {
            Permission.DRIVER_SHEET_READ,
        }
    ),
}


def has_permission(role: UserRole, permission: Permission) -> bool:
    return permission in ROLE_PERMISSIONS.get(role, frozenset())


def get_role_permissions(role: UserRole) -> list[str]:
    return sorted(perm.value for perm in ROLE_PERMISSIONS.get(role, frozenset()))