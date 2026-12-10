"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_DEMO_SESSION,
  DEMO_SESSION_STORAGE_KEY,
  ROLE_DEFINITIONS,
  parseStoredDemoSession,
  type OperationalRole,
  type RoleDefinition,
  type StoredDemoSession,
} from "./roleConfig";

export type DensityMode = "default" | "compact";

interface DemoSessionContextValue {
  readonly session: StoredDemoSession;
  readonly activeRole: OperationalRole;
  readonly roleDefinition: RoleDefinition;
  readonly density: DensityMode;
  readonly setActiveRole: (role: OperationalRole) => void;
  readonly toggleDensity: () => void;
}

const DemoSessionContext = createContext<DemoSessionContextValue | null>(null);

interface DemoSessionProviderProps {
  readonly children: ReactNode;
}

export function DemoSessionProvider({ children }: DemoSessionProviderProps) {
  const [session, setSession] =
    useState<StoredDemoSession>(DEFAULT_DEMO_SESSION);
  const [activeRole, setActiveRole] = useState<OperationalRole>(
    DEFAULT_DEMO_SESSION.defaultRole,
  );
  const [density, setDensity] = useState<DensityMode>("default");

  useEffect(() => {
    const raw = window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY);
    const hydrated = parseStoredDemoSession(raw);
    setSession(hydrated);
    setActiveRole(hydrated.defaultRole);
  }, []);

  function toggleDensity() {
    setDensity((prev) => (prev === "default" ? "compact" : "default"));
  }

  const value = useMemo<DemoSessionContextValue>(
    () => ({
      session,
      activeRole,
      roleDefinition: ROLE_DEFINITIONS[activeRole],
      density,
      setActiveRole,
      toggleDensity,
    }),
    [session, activeRole, density],
  );

  return (
    <DemoSessionContext.Provider value={value}>
      {children}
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
