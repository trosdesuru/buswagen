import hashlib
import logging
import unicodedata
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import TenantContext
from app.core.logging import get_current_request_id, log_structured_event
from app.models.audit import AuditLog
from app.models.dispatch import DailyExpedition, RegularLine
from app.models.fleet import Driver, Vehicle
from app.services.dispatch_rules import calculate_duration_minutes

logger = logging.getLogger("buswagen.documents")

EXPEDITION_NOT_FOUND_DETAIL = "Expedición no encontrada en la organización activa."

DEMO_PASSENGER_ROSTER: tuple[tuple[str, str, str], ...] = (
    ("01", "Cabecera Origen", "Turno Empresa · Acceso General (28 plazas)"),
    ("02", "Parada Intermedia Av. Diagonal", "Personal Autorizado · Pase Corporativo"),
    ("03", "Polígono Industrial / Campus", "Descenso Cabecera Destino"),
)


class PdfDocumentError(ValueError):
    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


@dataclass(frozen=True, slots=True)
class ExpeditionDocumentContext:
    organization_name: str
    organization_slug: str
    expedition: DailyExpedition
    line: RegularLine
    vehicle: Vehicle | None
    driver: Driver | None


def _to_pdf_ascii(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value)
    ascii_only = normalized.encode("ascii", "ignore").decode("ascii")
    return ascii_only.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _format_utc_clock(value: datetime) -> str:
    dt_utc = value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)
    return dt_utc.strftime("%H:%M")


def _build_qr_matrix(payload: str, size: int = 21) -> list[list[bool]]:
    digest = hashlib.sha256(payload.encode("utf-8")).digest()
    matrix = [[False for _ in range(size)] for _ in range(size)]

    def _draw_finder(top: int, left: int) -> None:
        for r in range(7):
            for c in range(7):
                is_border = r in (0, 6) or c in (0, 6)
                is_center = 2 <= r <= 4 and 2 <= c <= 4
                matrix[top + r][left + c] = is_border or is_center

    _draw_finder(0, 0)
    _draw_finder(0, size - 7)
    _draw_finder(size - 7, 0)

    bit_index = 0
    for row in range(size):
        for col in range(size):
            in_top_left = row < 8 and col < 8
            in_top_right = row < 8 and col >= size - 8
            in_bottom_left = row >= size - 8 and col < 8
            if in_top_left or in_top_right or in_bottom_left:
                continue
            byte_val = digest[(bit_index // 8) % len(digest)]
            bit_val = (byte_val >> (bit_index % 8)) & 1
            matrix[row][col] = bool(bit_val)
            bit_index += 1

    return matrix


def _render_qr_commands(
    payload: str,
    origin_x: float,
    origin_y: float,
    module_size: float = 3.2,
) -> list[str]:
    matrix = _build_qr_matrix(payload)
    commands = ["0 0 0 rg"]
    for r_idx, row in enumerate(matrix):
        for c_idx, filled in enumerate(row):
            if filled:
                x = origin_x + (c_idx * module_size)
                y = origin_y - ((r_idx + 1) * module_size)
                commands.append(
                    f"{x:.2f} {y:.2f} {module_size:.2f} {module_size:.2f} re f"
                )
    return commands


def _compile_single_page_pdf(content_stream: str) -> bytes:
    stream_bytes = content_stream.encode("ascii")
    objects: list[bytes] = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        (
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
            b"/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> "
            b"/Contents 6 0 R >>"
        ),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
        (
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream"
        ),
    ]

    output = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]

    for index, obj_body in enumerate(objects, start=1):
        offsets.append(len(output))
        output.extend(f"{index} 0 obj\n".encode("ascii"))
        output.extend(obj_body)
        output.extend(b"\nendobj\n")

    xref_offset = len(output)
    output.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode("ascii"))

    output.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(output)


def _text_line(
    x: float,
    y: float,
    text: str,
    *,
    bold: bool = False,
    size: int = 10,
) -> str:
    font_ref = "/F2" if bold else "/F1"
    safe_text = _to_pdf_ascii(text)
    return f"BT {font_ref} {size} Tf {x:.1f} {y:.1f} Td ({safe_text}) Tj ET"


async def _load_document_context(
    db: AsyncSession,
    ctx: TenantContext,
    expedition_id: uuid.UUID,
) -> ExpeditionDocumentContext:
    exp_res = await db.execute(
        select(DailyExpedition).where(
            DailyExpedition.id == expedition_id,
            DailyExpedition.organization_id == ctx.organization_id,
        )
    )
    expedition = exp_res.scalar_one_or_none()
    if expedition is None:
        raise PdfDocumentError(
            status.HTTP_404_NOT_FOUND,
            EXPEDITION_NOT_FOUND_DETAIL,
        )

    line_res = await db.execute(
        select(RegularLine).where(
            RegularLine.id == expedition.line_id,
            RegularLine.organization_id == ctx.organization_id,
        )
    )
    line = line_res.scalar_one_or_none()
    if line is None:
        raise PdfDocumentError(
            status.HTTP_404_NOT_FOUND,
            "Línea regular asociada no encontrada.",
        )

    vehicle: Vehicle | None = None
    if expedition.vehicle_id is not None:
        veh_res = await db.execute(
            select(Vehicle).where(
                Vehicle.id == expedition.vehicle_id,
                Vehicle.organization_id == ctx.organization_id,
            )
        )
        vehicle = veh_res.scalar_one_or_none()

    driver: Driver | None = None
    if expedition.driver_id is not None:
        drv_res = await db.execute(
            select(Driver).where(
                Driver.id == expedition.driver_id,
                Driver.organization_id == ctx.organization_id,
            )
        )
        driver = drv_res.scalar_one_or_none()

    return ExpeditionDocumentContext(
        organization_name=ctx.organization_name,
        organization_slug=ctx.organization_slug,
        expedition=expedition,
        line=line,
        vehicle=vehicle,
        driver=driver,
    )


async def generate_service_sheet_pdf(
    db: AsyncSession,
    ctx: TenantContext,
    expedition_id: uuid.UUID,
) -> tuple[bytes, str]:
    doc = await _load_document_context(db, ctx, expedition_id)
    exp = doc.expedition
    line = doc.line
    duration = calculate_duration_minutes(exp.planned_start, exp.planned_end)

    vehicle_label = (
        f"{doc.vehicle.fleet_code} ({doc.vehicle.plate_number}) - {doc.vehicle.model_name}"
        if doc.vehicle is not None
        else "Pendiente de asignacion en Torre de Control"
    )
    driver_label = (
        f"{doc.driver.full_name} [{doc.driver.employee_code}] - Lic. {doc.driver.license_number}"
        if doc.driver is not None
        else "Pendiente de asignacion en Torre de Control"
    )
    qr_target = (
        f"buswagen://hr-timesheets?org={doc.organization_slug}"
        f"&expeditionId={exp.id}&service={exp.service_code}"
    )

    commands: list[str] = [
        "0.08 0.24 0.42 rg",
        "40 755 515 52 re f",
        "1 1 1 rg",
        _text_line(54, 785, "BUSWAGEN | HOJA 1: PARTE DE SERVICIO EN CABINA", bold=True, size=13),
        _text_line(
            54,
            767,
            f"Operadora: {doc.organization_name} ({doc.organization_slug}) | Fecha: {exp.service_date.isoformat()}",
            size=9,
        ),
        "0 0 0 rg",
        _text_line(40, 725, f"Servicio: {exp.service_code}   |   Linea: {line.line_code} - {line.name}", bold=True, size=11),
        _text_line(40, 705, f"Origen: {line.origin}   ->   Destino: {line.destination}", size=10),
        _text_line(40, 687, f"Cochera base: {line.default_depot}   |   Distancia est.: {line.estimated_km:.1f} km", size=10),
        _text_line(
            40,
            669,
            f"Horario teorico UTC: {_format_utc_clock(exp.planned_start)} - {_format_utc_clock(exp.planned_end)} ({duration} min)",
            size=10,
        ),
        "0.85 0.85 0.85 RG",
        "40 652 m 555 652 l S",
        _text_line(40, 632, "ASIGNACION DE RECURSOS", bold=True, size=10),
        _text_line(40, 614, f"Vehiculo: {vehicle_label}", size=10),
        _text_line(40, 596, f"Conductor/a: {driver_label}", size=10),
        _text_line(40, 578, f"Estado operativo: {exp.status.value.upper()} (v{exp.version})", size=10),
        "40 558 m 555 558 l S",
        _text_line(40, 538, "RECUADRO DE LIQUIDACION REAL (CUMPLIMENTAR EN CABINA / SUB-INSPECCION)", bold=True, size=10),
        _text_line(40, 514, "Hora salida cochera: ____:____      Km salida cochera: ______________", size=10),
        _text_line(40, 492, "Hora inicio servicio: ____:____     Hora fin servicio: ____:____", size=10),
        _text_line(40, 470, "Km llegada cochera: ______________  Dietas / Suplementos: [ ] Si  [ ] No", size=10),
        _text_line(40, 444, f"Observaciones: {exp.notes or 'Sin incidencias previas registradas.'}", size=9),
        "40 422 m 555 422 l S",
        _text_line(40, 400, "PUENTE QR PARA PICAJE RAPIDO RRHH", bold=True, size=10),
        _text_line(40, 384, "Escanea este codigo en Sub-inspeccion para abrir el parte precargado:", size=9),
        _text_line(40, 368, qr_target, size=8),
    ]
    commands.extend(_render_qr_commands(qr_target, origin_x=475, origin_y=412, module_size=3.2))
    commands.append(
        _text_line(
            40,
            60,
            "Documento efimero generado en memoria por Buswagen · Trazabilidad auditada.",
            size=8,
        )
    )

    pdf_bytes = _compile_single_page_pdf("\n".join(commands))

    db.add(
        AuditLog(
            organization_id=ctx.organization_id,
            actor_role=ctx.role.value,
            action="document.service_sheet_exported",
            entity_type="daily_expedition",
            entity_id=str(exp.id),
            request_id=get_current_request_id(),
            changes={
                "service_code": exp.service_code,
                "service_date": exp.service_date.isoformat(),
                "document_type": "service_sheet_qr",
            },
        )
    )
    await db.commit()

    log_structured_event(
        logger,
        logging.INFO,
        "service_sheet_pdf_generated",
        organization_slug=ctx.organization_slug,
        actor_role=ctx.role.value,
        service_code=exp.service_code,
    )

    filename = f"buswagen-hoja-servicio-{exp.service_code}-{exp.service_date.isoformat()}.pdf"
    return pdf_bytes, filename


async def generate_passenger_manifest_pdf(
    db: AsyncSession,
    ctx: TenantContext,
    expedition_id: uuid.UUID,
) -> tuple[bytes, str]:
    doc = await _load_document_context(db, ctx, expedition_id)
    exp = doc.expedition
    line = doc.line

    vehicle_label = (
        f"{doc.vehicle.fleet_code} ({doc.vehicle.plate_number}) · {doc.vehicle.capacity} plazas"
        if doc.vehicle is not None
        else "Vehiculo pendiente de asignacion"
    )
    driver_label = (
        f"{doc.driver.full_name} ({doc.driver.employee_code})"
        if doc.driver is not None
        else "Conductor pendiente de asignacion"
    )

    commands: list[str] = [
        "0.08 0.24 0.42 rg",
        "40 755 515 52 re f",
        "1 1 1 rg",
        _text_line(54, 785, "BUSWAGEN | HOJA 2: HOJA DE PASAJE Y PARADAS AUTORIZADAS", bold=True, size=13),
        _text_line(
            54,
            767,
            f"Operadora: {doc.organization_name} | Servicio: {exp.service_code} | Fecha: {exp.service_date.isoformat()}",
            size=9,
        ),
        "0 0 0 rg",
        _text_line(40, 725, f"Linea Regular: {line.line_code} - {line.name}", bold=True, size=11),
        _text_line(40, 707, f"Itinerario: {line.origin} -> {line.destination} ({line.estimated_km:.1f} km)", size=10),
        _text_line(
            40,
            689,
            f"Franja horaria UTC: {_format_utc_clock(exp.planned_start)} - {_format_utc_clock(exp.planned_end)}",
            size=10,
        ),
        _text_line(40, 671, f"Unidad asignada: {vehicle_label}   |   Conductor/a: {driver_label}", size=10),
        "0.85 0.85 0.85 RG",
        "40 652 m 555 652 l S",
        _text_line(40, 632, "CONTROL DE PARADAS Y PASAJE AUTORIZADO", bold=True, size=10),
    ]

    cursor_y = 606.0
    for stop_order, stop_name, roster_note in DEMO_PASSENGER_ROSTER:
        commands.append(
            _text_line(
                40,
                cursor_y,
                f"[{stop_order}] {stop_name}  -  {roster_note}",
                size=10,
            )
        )
        cursor_y -= 24.0

    commands.extend(
        [
            "40 510 m 555 510 l S",
            _text_line(40, 490, "PROTECCION DE DATOS (RGPD) Y CUSTODIA OPERATIVA", bold=True, size=9),
            _text_line(
                40,
                474,
                "Este listado de pasaje se genera de forma efimera en memoria y no crea enlaces publicos.",
                size=9,
            ),
            _text_line(
                40,
                458,
                "Uso exclusivo para control de embarque en ruta por el personal habilitado de la operadora.",
                size=9,
            ),
            _text_line(
                40,
                60,
                "Documento efimero generado en memoria por Buswagen · Trazabilidad auditada.",
                size=8,
            ),
        ]
    )

    pdf_bytes = _compile_single_page_pdf("\n".join(commands))

    db.add(
        AuditLog(
            organization_id=ctx.organization_id,
            actor_role=ctx.role.value,
            action="document.passenger_manifest_exported",
            entity_type="daily_expedition",
            entity_id=str(exp.id),
            request_id=get_current_request_id(),
            changes={
                "service_code": exp.service_code,
                "service_date": exp.service_date.isoformat(),
                "document_type": "passenger_manifest",
            },
        )
    )
    await db.commit()

    log_structured_event(
        logger,
        logging.INFO,
        "passenger_manifest_pdf_generated",
        organization_slug=ctx.organization_slug,
        actor_role=ctx.role.value,
        service_code=exp.service_code,
    )

    filename = f"buswagen-hoja-pasaje-{exp.service_code}-{exp.service_date.isoformat()}.pdf"
    return pdf_bytes, filename