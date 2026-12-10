import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.models.organization import Organization
from app.models.user import User, UserRole

DEPOT_ZONA_FRANCA = "Cochera Zona Franca"
DEPOT_SUR = "Cocheras Sur"
DEPOT_NORTE = "Cochera Norte"

DEMO_USERS: tuple[tuple[str, str, UserRole], ...] = (
    ("admin@autocaresdemo.es", "Elena Ferrer (Dirección)", UserRole.ADMIN),
    ("trafico@autocaresdemo.es", "Marc Serra (Tráfico)", UserRole.TRAFFIC_MANAGER),
    ("inspector@autocaresdemo.es", "Raúl Domínguez (Inspección)", UserRole.INSPECTOR),
    (
        "subinspector@autocaresdemo.es",
        "Núria Camps (Sub-inspección)",
        UserRole.SUB_INSPECTOR,
    ),
    ("rrhh@autocaresdemo.es", "Laura Gómez (RRHH y Finanzas)", UserRole.HR_FINANCE),
    ("conductor@autocaresdemo.es", "Javier Navarro (Conductor)", UserRole.DRIVER),
)

DEMO_VEHICLES: tuple[tuple[str, str, str, int, str, VehicleStatus], ...] = (
    (
        "BUS-101",
        "4120-KLM",
        "Mercedes-Benz Intouro",
        55,
        DEPOT_ZONA_FRANCA,
        VehicleStatus.ACTIVE,
    ),
    (
        "BUS-102",
        "8894-PRT",
        "Irisbus Crossway LE",
        59,
        DEPOT_ZONA_FRANCA,
        VehicleStatus.MAINTENANCE,
    ),
    (
        "BUS-103",
        "2051-MNR",
        "Scania Touring HD",
        55,
        DEPOT_SUR,
        VehicleStatus.RESERVE,
    ),
    (
        "BUS-104",
        "6319-LBV",
        "MAN Lion's Intercity",
        57,
        DEPOT_ZONA_FRANCA,
        VehicleStatus.ACTIVE,
    ),
    (
        "BUS-105",
        "7482-NDX",
        "Volvo 8900",
        61,
        DEPOT_NORTE,
        VehicleStatus.ACTIVE,
    ),
    (
        "BUS-106",
        "9103-JHG",
        "Iveco Evadys",
        53,
        DEPOT_SUR,
        VehicleStatus.RESERVE,
    ),
)

DEMO_DRIVERS: tuple[tuple[str, str, str, str, DriverStatus], ...] = (
    ("COND-001", "Javier Navarro", "D-4829104", "+34 610 112 201", DriverStatus.ON_DUTY),
    ("COND-002", "Marta Soler", "D-4829105", "+34 610 112 202", DriverStatus.AVAILABLE),
    (
        "COND-003",
        "Antonio Morales",
        "D-4829106",
        "+34 610 112 203",
        DriverStatus.AVAILABLE,
    ),
    ("COND-004", "Elena Vidal", "D-4829107", "+34 610 112 204", DriverStatus.ON_DUTY),
    ("COND-005", "Jordi Puig", "D-4829108", "+34 610 112 205", DriverStatus.REST),
    (
        "COND-006",
        "Carmen Delgado",
        "D-4829109",
        "+34 610 112 206",
        DriverStatus.AVAILABLE,
    ),
)


def _build_locked_demo_credential() -> str:
    return f"!locked-demo-{uuid.uuid4().hex}"


async def seed_demo_tenant(session: AsyncSession) -> None:
    result = await session.execute(
        select(Organization).where(Organization.slug == settings.DEMO_ORG_SLUG)
    )
    organization = result.scalar_one_or_none()

    if organization is None:
        organization = Organization(
            name="Autocares Demo S.L.",
            slug=settings.DEMO_ORG_SLUG,
            tax_id="B67001928",
            is_demo=True,
            is_active=True,
        )
        session.add(organization)
        await session.flush()

    existing_emails_res = await session.execute(
        select(User.email).where(User.organization_id == organization.id)
    )
    existing_emails = set(existing_emails_res.scalars().all())

    for email, full_name, role in DEMO_USERS:
        if email not in existing_emails:
            session.add(
                User(
                    organization_id=organization.id,
                    email=email,
                    full_name=full_name,
                    role=role,
                    hashed_password=_build_locked_demo_credential(),
                    is_active=True,
                )
            )

    existing_plates_res = await session.execute(
        select(Vehicle.plate_number).where(Vehicle.organization_id == organization.id)
    )
    existing_plates = set(existing_plates_res.scalars().all())

    for fleet_code, plate, model_name, capacity, depot, v_status in DEMO_VEHICLES:
        if plate not in existing_plates:
            session.add(
                Vehicle(
                    organization_id=organization.id,
                    fleet_code=fleet_code,
                    plate_number=plate,
                    model_name=model_name,
                    capacity=capacity,
                    depot_name=depot,
                    status=v_status,
                )
            )

    existing_codes_res = await session.execute(
        select(Driver.employee_code).where(Driver.organization_id == organization.id)
    )
    existing_codes = set(existing_codes_res.scalars().all())

    for emp_code, full_name, license_num, phone, d_status in DEMO_DRIVERS:
        if emp_code not in existing_codes:
            session.add(
                Driver(
                    organization_id=organization.id,
                    employee_code=emp_code,
                    full_name=full_name,
                    license_number=license_num,
                    phone=phone,
                    status=d_status,
                )
            )

    await session.commit()