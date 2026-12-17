export const ACTOR_ROLES = [
  "traffic_manager",
  "inspector",
  "sub_inspector",
  "hr_finance",
  "driver",
  "admin",
] as const;

export type ActorRole = (typeof ACTOR_ROLES)[number];

export interface TenantContext {
  readonly orgSlug: string;
  readonly role: ActorRole;
}

export type SemanticTone =
  "success" | "info" | "warning" | "danger" | "neutral";

export interface DomainOption<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
  readonly disabled?: boolean;
}

export type ThemeMode = "light" | "dark";

export interface DemoModeEnvOptions {
  readonly rawFlag?: string;
  readonly nodeEnv?: string;
}

export const THEME_STORAGE_KEY = "buswagen_theme";
export const DEMO_SESSION_STORAGE_KEY = "buswagen_demo_session";
export const DEMO_ORG_SLUG = "autocares-demo";

const ACTOR_ROLE_SET: ReadonlySet<string> = new Set<string>(ACTOR_ROLES);

export function isActorRole(value: unknown): value is ActorRole {
  return typeof value === "string" && ACTOR_ROLE_SET.has(value);
}

export function isDemoEnvironmentEnabled(
  options?: DemoModeEnvOptions,
): boolean {
  const rawFlag =
    options !== undefined && "rawFlag" in options
      ? options.rawFlag
      : process.env.NEXT_PUBLIC_DEMO_ENABLED;
  const nodeEnv =
    options !== undefined && "nodeEnv" in options
      ? options.nodeEnv
      : process.env.NODE_ENV;

  if (rawFlag !== undefined) {
    const normalized = rawFlag.trim().toLowerCase();
    return normalized === "true" || normalized === "1";
  }
  return nodeEnv !== "production";
}

export function resolveIsDemoMode(
  orgSlug: string,
  options?: DemoModeEnvOptions,
): boolean {
  return isDemoEnvironmentEnabled(options) && orgSlug === DEMO_ORG_SLUG;
}
