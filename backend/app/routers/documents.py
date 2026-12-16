import uuid

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response

from app.core.deps import DbSession, DispatchReadTenant
from app.services import pdf_bridge_service
from app.services.pdf_bridge_service import PdfDocumentError

router = APIRouter(prefix="/api/v1/dispatch", tags=["documents"])

EPHEMERAL_PDF_HEADERS = {
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    "Pragma": "no-cache",
}


@router.get("/expeditions/{expedition_id}/service-sheet.pdf")
async def download_service_sheet_pdf(
    expedition_id: uuid.UUID,
    db: DbSession,
    ctx: DispatchReadTenant,
) -> Response:
    try:
        pdf_bytes, filename = await pdf_bridge_service.generate_service_sheet_pdf(
            db,
            ctx,
            expedition_id,
        )
    except PdfDocumentError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            **EPHEMERAL_PDF_HEADERS,
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )


@router.get("/expeditions/{expedition_id}/passenger-manifest.pdf")
async def download_passenger_manifest_pdf(
    expedition_id: uuid.UUID,
    db: DbSession,
    ctx: DispatchReadTenant,
) -> Response:
    try:
        pdf_bytes, filename = (
            await pdf_bridge_service.generate_passenger_manifest_pdf(
                db,
                ctx,
                expedition_id,
            )
        )
    except PdfDocumentError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.detail,
        ) from exc

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            **EPHEMERAL_PDF_HEADERS,
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )