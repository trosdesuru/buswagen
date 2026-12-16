import asyncio
import uuid
from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse

from app.core.deps import DbSession, TenantContext, get_tenant_context
from app.core.events import DEFAULT_HEARTBEAT_SECONDS, tenant_event_broker
from app.core.rbac import Permission, has_permission

router = APIRouter(prefix="/api/v1/events", tags=["events"])


async def _resolve_stream_tenant(
    db: DbSession,
    org_slug: Annotated[str | None, Query(min_length=2, max_length=80)] = None,
    role: Annotated[str | None, Query(min_length=2, max_length=32)] = None,
    x_org_slug: Annotated[str | None, Header(alias="X-Org-Slug")] = None,
    x_user_role: Annotated[str | None, Header(alias="X-User-Role")] = None,
) -> TenantContext:
    effective_org = org_slug if org_slug is not None else x_org_slug
    effective_role = role if role is not None else x_user_role

    ctx = await get_tenant_context(
        db=db,
        x_org_slug=effective_org,
        x_user_role=effective_role,
    )
    if not has_permission(ctx.role, Permission.DISPATCH_READ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"El rol '{ctx.role.value}' carece del permiso "
                f"'{Permission.DISPATCH_READ.value}'."
            ),
        )
    return ctx


async def _stream_tenant_events(
    request: Request,
    organization_id: uuid.UUID,
    heartbeat_seconds: float = DEFAULT_HEARTBEAT_SECONDS,
    max_events: int | None = None,
) -> AsyncIterator[str]:
    yield "retry: 3000\n: connected\n\n"
    emitted = 0

    async with tenant_event_broker.subscribe(organization_id) as queue:
        while True:
            if await request.is_disconnected():
                break
            if max_events is not None and emitted >= max_events:
                break

            try:
                event = await asyncio.wait_for(
                    queue.get(),
                    timeout=heartbeat_seconds,
                )
                yield event.to_sse_frame()
                emitted += 1
            except TimeoutError:
                yield ": keep-alive\n\n"


@router.get("/stream")
async def stream_operational_events(
    request: Request,
    ctx: Annotated[TenantContext, Depends(_resolve_stream_tenant)],
    max_events: Annotated[int | None, Query(ge=1, le=100)] = None,
) -> StreamingResponse:
    return StreamingResponse(
        _stream_tenant_events(
            request=request,
            organization_id=ctx.organization_id,
            max_events=max_events,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )