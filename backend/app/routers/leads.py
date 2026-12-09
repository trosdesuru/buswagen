from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import get_db
from app.models.lead import DemoLead
from app.schemas.lead import DemoAccessResponse, DemoLeadCreate

router = APIRouter(prefix="/api/v1/leads", tags=["leads"])

DbSession = Annotated[AsyncSession, Depends(get_db)]


@router.post(
    "/demo-access",
    response_model=DemoAccessResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_demo_access(
    payload: DemoLeadCreate,
    db: DbSession,
) -> DemoAccessResponse:
    if not settings.DEMO_MODE_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="El acceso automático al entorno demo no está disponible.",
        )

    lead = DemoLead(
        full_name=payload.full_name,
        company_name=payload.company_name,
        email=payload.email,
        phone=payload.phone,
        fleet_size=payload.fleet_size,
        primary_pain=payload.primary_pain,
    )
    db.add(lead)
    await db.commit()
    await db.refresh(lead)

    return DemoAccessResponse(
        lead_id=lead.id,
        demo_org_slug=settings.DEMO_ORG_SLUG,
        demo_org_name="Autocares Demo S.L.",
        default_role="traffic_manager",
        redirect_path="/dispatch?demo=1",
    )