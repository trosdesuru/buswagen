"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEMO_SESSION_STORAGE_KEY,
  resolveIsDemoMode,
  type ActorRole,
  type TenantContext,
} from "@shared/model/session";
import {
  DEFAULT_DEMO_SESSION,
  ROLE_DEFINITIONS,
  parseStoredDemoSession,
  type RoleDefinition,
  type StoredDemoSession,
} from "./roleConfig";

interface DemoSessionContextValue {
  readonly session: StoredDemoSession;
  readonly activeRole: ActorRole;
  readonly roleDefinition: RoleDefinition;
  readonly tenant: TenantContext;
  readonly isHydrated: boolean;
  readonly isDemoMode: boolean;
  readonly setActiveRole: (role: ActorRole) => void;
  readonly updateVisitorName: (nextName: string) => void;
}

const DemoSessionContext = createContext<DemoSessionContextValue | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function persistVisitorNameInStorage(normalizedName: string | null): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const record: Record<string, unknown> = isRecord(parsed)
      ? { ...parsed }
      : {};
    record.visitor_name = normalizedName;
    window.sessionStorage.setItem(
      DEMO_SESSION_STORAGE_KEY,
      JSON.stringify(record),
    );
  } catch {
    // Ignorar errores de cuota o almacenamiento restringido
  }
}

interface DemoSessionProviderProps {
  readonly children: ReactNode;
}

export function DemoSessionProvider({
  children,
}: Readonly<DemoSessionProviderProps>) {
  const [session, setSession] =
    useState<StoredDemoSession>(DEFAULT_DEMO_SESSION);
  const [activeRole, setActiveRole] = useState<ActorRole>(
    DEFAULT_DEMO_SESSION.defaultRole,
  );
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY);
      const hydrated = parseStoredDemoSession(raw);
      setSession(hydrated);
      setActiveRole(hydrated.defaultRole);
    } catch {
      // Mantener DEFAULT_DEMO_SESSION si sessionStorage está bloqueado
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const updateVisitorName = useCallback((nextName: string) => {
    const trimmed = nextName.trim();
    const normalized = trimmed.length > 0 ? trimmed : null;
    setSession((prev) => ({
      ...prev,
      visitorName: normalized,
    }));
    persistVisitorNameInStorage(normalized);
  }, []);

  const tenant = useMemo<TenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const isDemoMode = useMemo<boolean>(
    () => resolveIsDemoMode(session.demoOrgSlug),
    [session.demoOrgSlug],
  );

  const value = useMemo<DemoSessionContextValue>(
    () => ({
      session,
      activeRole,
      roleDefinition: ROLE_DEFINITIONS[activeRole],
      tenant,
      isHydrated,
      isDemoMode,
      setActiveRole,
      updateVisitorName,
    }),
    [session, activeRole, tenant, isHydrated, isDemoMode, updateVisitorName],
  );

  return (
    <DemoSessionContext.Provider value={value}>
      {isHydrated ? children : null}
    </DemoSessionContext.Provider>
  );
}

export function useDemoSession(): DemoSessionContextValue {
  const context = useContext(DemoSessionContext);
  if (!context) {
    throw new Error(
      "useDemoSession debe utilizarse dentro de DemoSessionProvider.",
    );
  }
  return context;
}
