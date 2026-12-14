import uuid
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.dispatch import (
    DailyExpedition,
    ExpeditionStatus,
    LineScheduleTemplate,
    RegularLine,
)
from app.models.fleet import Driver, DriverStatus, Vehicle, VehicleStatus
from app.models.incident import (
    IncidentSeverity,
    IncidentStatus,
    IncidentType,
    OperationalIncident,
)
from app.models.organization import Organization
from app.models.user import User, UserRole

DEPOT_ZONA_FRANCA = "Cochera Zona Franca"
DEPOT_SUR = "Cocheras Sur"
DEPOT_NORTE = "Cochera Norte"
ALL_WEEKDAYS = "1,2,3,4,5,6,7"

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

DEMO_REGULAR_LINES: tuple[tuple[str, str, str, str, str, float, int], ...] = (
    (
        "L-04",
        "Zona Franca – Estación Norte",
        "Cochera Zona Franca",
        "Estación Norte",
        DEPOT_ZONA_FRANCA,
        24.5,
        155,
    ),
    (
        "L-09",
        "Circular Centro – Cocheras Sur",
        "Cocheras Sur",
        "Plaza Cataluña",
        DEPOT_SUR,
        19.2,
        210,
    ),
    (
        "L-12",
        "Lanzadera Campus Universitario",
        "Cochera Norte",
        "Campus Universitario",
        DEPOT_NORTE,
        28.0,
        195,
    ),
)

DEMO_TEMPLATES: tuple[tuple[str, str, time, time, str], ...] = (
    ("L-04", "L04-M1", time(6, 30), time(9, 5), ALL_WEEKDAYS),
    ("L-04", "L04-M2", time(10, 15), time(14, 5), ALL_WEEKDAYS),
    ("L-09", "L09-M1", time(7, 0), time(10, 30), ALL_WEEKDAYS),
    ("L-09", "L09-T1", time(15, 0), time(18, 30), ALL_WEEKDAYS),
    ("L-12", "L12-M1", time(8, 0), time(11, 15), ALL_WEEKDAYS),
    ("L-12", "L12-T1", time(16, 0), time(19, 30), ALL_WEEKDAYS),
)

DEMO_EXPEDITION_ASSIGNMENTS: dict[
    str, tuple[str | None, str | None, ExpeditionStatus, str | None]
] = {
    "L04-M1": ("BUS-101", "COND-001", ExpeditionStatus.IN_PROGRESS, None),
    "L04-M2": ("BUS-101", "COND-001", ExpeditionStatus.SCHEDULED, None),
    "L09-M1": ("BUS-104", "COND-004", ExpeditionStatus.IN_PROGRESS, None),
    "L09-T1": ("BUS-104", "COND-004", ExpeditionStatus.SCHEDULED, None),
    "L12-M1": ("BUS-105", "COND-002", ExpeditionStatus.SCHEDULED, None),
    "L12-T1": (
        None,
        None,
        ExpeditionStatus.UNASSIGNED,
        "Pendiente de asignar vehículo y conductor de tarde",
    ),
}


def _build_locked_demo_credential() -> str:
    return f"!locked-demo-{uuid.uuid4().hex}"


def _build_planned_window(
    service_date: date,
    departure_time: time,
    arrival_time: time,
) -> tuple[datetime, datetime]:
    planned_start = datetime.combine(service_date, departure_time, tzinfo=UTC)
    end_date = (
        service_date + timedelta(days=1)
        if arrival_time <= departure_time
        else service_date
    )
    planned_end = datetime.combine(end_date, arrival_time, tzinfo=UTC)
    return planned_start, planned_end


async def _seed_users(session: AsyncSession, org_id: uuid.UUID) -> None:
    existing_res = await session.execute(
        select(User.email).where(User.organization_id == org_id)
    )
    existing_emails = set(existing_res.scalars().all())

    for email, full_name, role in DEMO_USERS:
        if email not in existing_emails:
            session.add(
                User(
                    organization_id=org_id,
                    email=email,
                    full_name=full_name,
                    role=role,
                    hashed_password=_build_locked_demo_credential(),
                    is_active=True,
                )
            )


async def _seed_vehicles(
    session: AsyncSession,
    org_id: uuid.UUID,
) -> dict[str, Vehicle]:
    existing_res = await session.execute(
        select(Vehicle).where(Vehicle.organization_id == org_id)
    )
    existing_vehicles = list(existing_res.scalars().all())
    existing_plates = {vehicle.plate_number for vehicle in existing_vehicles}

    for fleet_code, plate, model_name, capacity, depot, v_status in DEMO_VEHICLES:
        if plate not in existing_plates:
            vehicle = Vehicle(
                organization_id=org_id,
                fleet_code=fleet_code,
                plate_number=plate,
                model_name=model_name,
                capacity=capacity,
                depot_name=depot,
                status=v_status,
            )
            session.add(vehicle)
            existing_vehicles.append(vehicle)

    await session.flush()
    return {vehicle.fleet_code: vehicle for vehicle in existing_vehicles}


async def _seed_drivers(
    session: AsyncSession,
    org_id: uuid.UUID,
) -> dict[str, Driver]:
    existing_res = await session.execute(
        select(Driver).where(Driver.organization_id == org_id)
    )
    existing_drivers = list(existing_res.scalars().all())
    existing_codes = {driver.employee_code for driver in existing_drivers}

    for emp_code, full_name, license_num, phone, d_status in DEMO_DRIVERS:
        if emp_code not in existing_codes:
            driver = Driver(
                organization_id=org_id,
                employee_code=emp_code,
                full_name=full_name,
                license_number=license_num,
                phone=phone,
                status=d_status,
            )
            session.add(driver)
            existing_drivers.append(driver)

    await session.flush()
    return {driver.employee_code: driver for driver in existing_drivers}


async def _seed_regular_lines(
    session: AsyncSession,
    org_id: uuid.UUID,
) -> dict[str, RegularLine]:
    lines_res = await session.execute(
        select(RegularLine).where(RegularLine.organization_id == org_id)
    )
    lines_by_code = {line.line_code: line for line in lines_res.scalars().all()}

    for (
        line_code,
        name,
        origin,
        destination,
        depot,
        km,
        minutes,
    ) in DEMO_REGULAR_LINES:
        if line_code not in lines_by_code:
            line = RegularLine(
                organization_id=org_id,
                line_code=line_code,
                name=name,
                origin=origin,
                destination=destination,
                default_depot=depot,
                estimated_km=km,
                estimated_minutes=minutes,
                is_active=True,
            )
            session.add(line)
            lines_by_code[line_code] = line

    await session.flush()
    return lines_by_code


async def _seed_schedule_templates(
    session: AsyncSession,
    org_id: uuid.UUID,
    lines_by_code: dict[str, RegularLine],
) -> dict[str, LineScheduleTemplate]:
    templates_res = await session.execute(
        select(LineScheduleTemplate).where(
            LineScheduleTemplate.organization_id == org_id
        )
    )
    templates_by_code = {
        item.service_code: item for item in templates_res.scalars().all()
    }

    for line_code, service_code, dep_time, arr_time, weekdays in DEMO_TEMPLATES:
        if service_code not in templates_by_code:
            line = lines_by_code[line_code]
            created_template = LineScheduleTemplate(
                organization_id=org_id,
                line_id=line.id,
                service_code=service_code,
                departure_time=dep_time,
                arrival_time=arr_time,
                weekdays=weekdays,
                is_active=True,
            )
            session.add(created_template)
            templates_by_code[service_code] = created_template

    await session.flush()
    return templates_by_code


async def _seed_daily_expeditions(
    session: AsyncSession,
    org_id: uuid.UUID,
    templates_by_code: dict[str, LineScheduleTemplate],
    vehicles_by_code: dict[str, Vehicle],
    drivers_by_code: dict[str, Driver],
) -> dict[str, DailyExpedition]:
    today = datetime.now(UTC).date()
    expeditions_res = await session.execute(
        select(DailyExpedition).where(
            DailyExpedition.organization_id == org_id,
            DailyExpedition.service_date == today,
        )
    )
    expeditions_by_code = {
        item.service_code: item for item in expeditions_res.scalars().all()
    }

    for service_code, assignment in DEMO_EXPEDITION_ASSIGNMENTS.items():
        if service_code in expeditions_by_code:
            continue
        matched_template = templates_by_code.get(service_code)
        if matched_template is None:
            continue

        fleet_code, emp_code, exp_status, notes = assignment
        vehicle = vehicles_by_code.get(fleet_code) if fleet_code else None
        driver = drivers_by_code.get(emp_code) if emp_code else None
        planned_start, planned_end = _build_planned_window(
            today,
            matched_template.departure_time,
            matched_template.arrival_time,
        )

        expedition = DailyExpedition(
            organization_id=org_id,
            line_id=matched_template.line_id,
            template_id=matched_template.id,
            service_date=today,
            service_code=service_code,
            planned_start=planned_start,
            planned_end=planned_end,
            vehicle_id=vehicle.id if vehicle else None,
            driver_id=driver.id if driver else None,
            status=exp_status,
            notes=notes,
        )
        session.add(expedition)
        expeditions_by_code[service_code] = expedition

    await session.flush()
    return expeditions_by_code


async def _seed_demo_incidents(
    session: AsyncSession,
    org_id: uuid.UUID,
    expeditions_by_code: dict[str, DailyExpedition],
) -> None:
    target_expedition = expeditions_by_code.get("L09-M1")
    if target_expedition is None:
        return

    existing_res = await session.execute(
        select(OperationalIncident.id).where(
            OperationalIncident.organization_id == org_id,
            OperationalIncident.expedition_id == target_expedition.id,
        )
    )
    if existing_res.scalar_one_or_none() is not None:
        return

    if target_expedition.status == ExpeditionStatus.IN_PROGRESS:
        target_expedition.status = ExpeditionStatus.INCIDENT

    session.add(
        OperationalIncident(
            organization_id=org_id,
            expedition_id=target_expedition.id,
            incident_type=IncidentType.BREAKDOWN,
            severity=IncidentSeverity.HIGH,
            status=IncidentStatus.OPEN,
            title="Fallo neumático en puerta central (BUS-104)",
            description=(
                "El autobús BUS-104 reporta pérdida de presión en puerta "
                "central en Plaza Cataluña. Requiere relevo de unidad desde "
                "Cocheras Sur."
            ),
            reported_by_role=UserRole.INSPECTOR.value,
            original_vehicle_id=target_expedition.vehicle_id,
            original_driver_id=target_expedition.driver_id,
        )
    )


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

    await _seed_users(session, organization.id)
    vehicles_by_code = await _seed_vehicles(session, organization.id)
    drivers_by_code = await _seed_drivers(session, organization.id)
    lines_by_code = await _seed_regular_lines(session, organization.id)
    templates_by_code = await _seed_schedule_templates(
        session,
        organization.id,
        lines_by_code,
    )
    expeditions_by_code = await _seed_daily_expeditions(
        session,
        organization.id,
        templates_by_code,
        vehicles_by_code,
        drivers_by_code,
    )
    await _seed_demo_incidents(session, organization.id, expeditions_by_code)
    await session.commit()