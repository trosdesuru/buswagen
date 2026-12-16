import asyncio
import json
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Literal

TenantEventType = Literal["dispatch.updated", "incident.updated"]

DEFAULT_QUEUE_MAXSIZE = 64
DEFAULT_HEARTBEAT_SECONDS = 25.0


@dataclass(frozen=True, slots=True)
class TenantEvent:
    event_type: TenantEventType
    organization_id: uuid.UUID
    entity_id: str
    service_code: str | None = None
    timestamp: str = field(
        default_factory=lambda: datetime.now(UTC).isoformat()
    )

    def to_sse_frame(self) -> str:
        payload = json.dumps(
            {
                "type": self.event_type,
                "organization_id": str(self.organization_id),
                "entity_id": self.entity_id,
                "service_code": self.service_code,
                "timestamp": self.timestamp,
            },
            ensure_ascii=False,
        )
        return f"event: {self.event_type}\ndata: {payload}\n\n"


class TenantEventBroker:
    def __init__(self) -> None:
        self._subscribers: dict[uuid.UUID, set[asyncio.Queue[TenantEvent]]] = {}

    @asynccontextmanager
    async def subscribe(
        self,
        organization_id: uuid.UUID,
        *,
        maxsize: int = DEFAULT_QUEUE_MAXSIZE,
    ) -> AsyncIterator[asyncio.Queue[TenantEvent]]:
        queue: asyncio.Queue[TenantEvent] = asyncio.Queue(maxsize=maxsize)
        org_queues = self._subscribers.setdefault(organization_id, set())
        org_queues.add(queue)
        try:
            yield queue
        finally:
            org_queues.discard(queue)
            if not org_queues:
                self._subscribers.pop(organization_id, None)

    def publish(self, event: TenantEvent) -> int:
        org_queues = self._subscribers.get(event.organization_id)
        if not org_queues:
            return 0

        delivered = 0
        for queue in tuple(org_queues):
            if queue.full():
                try:
                    queue.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            try:
                queue.put_nowait(event)
                delivered += 1
            except asyncio.QueueFull:
                continue
        return delivered

    def subscriber_count(self, organization_id: uuid.UUID) -> int:
        return len(self._subscribers.get(organization_id, ()))


tenant_event_broker = TenantEventBroker()