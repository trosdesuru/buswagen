"use client";

import { useEffect, useRef } from "react";
import { getApiBaseUrl, type TenantContextHeaders } from "./client";

export type TenantOperationalEventType =
  "dispatch.updated" | "incident.updated";

export interface TenantOperationalEvent {
  readonly type: TenantOperationalEventType;
  readonly organization_id: string;
  readonly entity_id: string;
  readonly service_code: string | null;
  readonly timestamp: string;
}

export interface UseTenantEventStreamOptions {
  readonly tenant: TenantContextHeaders;
  readonly enabled?: boolean;
  readonly onEvent: (event: TenantOperationalEvent) => void;
}

const SUBSCRIBED_EVENT_TYPES: readonly TenantOperationalEventType[] = [
  "dispatch.updated",
  "incident.updated",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOperationalEventType(
  value: unknown,
): value is TenantOperationalEventType {
  return value === "dispatch.updated" || value === "incident.updated";
}

function parseTenantEventPayload(
  rawData: string,
): TenantOperationalEvent | null {
  try {
    const parsed: unknown = JSON.parse(rawData);
    if (!isRecord(parsed)) {
      return null;
    }
    if (
      !isOperationalEventType(parsed.type) ||
      typeof parsed.organization_id !== "string" ||
      typeof parsed.entity_id !== "string" ||
      typeof parsed.timestamp !== "string"
    ) {
      return null;
    }

    const serviceCode =
      typeof parsed.service_code === "string" ? parsed.service_code : null;

    return {
      type: parsed.type,
      organization_id: parsed.organization_id,
      entity_id: parsed.entity_id,
      service_code: serviceCode,
      timestamp: parsed.timestamp,
    };
  } catch {
    return null;
  }
}

function buildStreamUrl(tenant: TenantContextHeaders): string {
  const params = new URLSearchParams({
    org_slug: tenant.orgSlug,
    role: tenant.role,
  });
  return `${getApiBaseUrl()}/api/v1/events/stream?${params.toString()}`;
}

export function useTenantEventStream({
  tenant,
  enabled = true,
  onEvent,
}: Readonly<UseTenantEventStreamOptions>): void {
  const onEventRef = useRef(onEvent);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const { orgSlug, role } = tenant;

  useEffect(() => {
    if (
      !enabled ||
      typeof window === "undefined" ||
      typeof EventSource === "undefined"
    ) {
      return;
    }

    const streamUrl = buildStreamUrl({ orgSlug, role });
    const eventSource = new EventSource(streamUrl);

    function handleIncomingEvent(event: Event): void {
      if (
        typeof MessageEvent === "undefined" ||
        !(event instanceof MessageEvent) ||
        typeof event.data !== "string"
      ) {
        return;
      }

      const parsed = parseTenantEventPayload(event.data);
      if (parsed !== null) {
        onEventRef.current(parsed);
      }
    }

    for (const eventType of SUBSCRIBED_EVENT_TYPES) {
      eventSource.addEventListener(eventType, handleIncomingEvent);
    }

    return () => {
      for (const eventType of SUBSCRIBED_EVENT_TYPES) {
        eventSource.removeEventListener(eventType, handleIncomingEvent);
      }
      eventSource.close();
    };
  }, [orgSlug, role, enabled]);
}
