export const DEFAULT_OPERATIONAL_TIME_ZONE = "Europe/Madrid";
export const DEFAULT_OPERATIONAL_LOCALE = "es-ES";

export interface OperationalDateTimeOptions {
  readonly timeZone?: string;
  readonly locale?: string;
  readonly invalidFallback?: string;
}

export function isValidTimeZone(
  timeZone: string | undefined,
): timeZone is string {
  if (!timeZone || timeZone.trim().length === 0) {
    return false;
  }
  try {
    new Intl.DateTimeFormat(DEFAULT_OPERATIONAL_LOCALE, { timeZone });
    return true;
  } catch {
    return false;
  }
}

function resolveTimeZone(timeZone: string | undefined): string {
  return isValidTimeZone(timeZone) ? timeZone : DEFAULT_OPERATIONAL_TIME_ZONE;
}

function resolveLocale(locale: string | undefined): string {
  if (!locale || locale.trim().length === 0) {
    return DEFAULT_OPERATIONAL_LOCALE;
  }
  try {
    new Intl.DateTimeFormat(locale);
    return locale;
  } catch {
    return DEFAULT_OPERATIONAL_LOCALE;
  }
}

export function parseValidDate(
  value: string | Date | null | undefined,
): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  const parsed = value instanceof Date ? new Date() : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatOperationalTime(
  value: string | Date | null | undefined,
  options: OperationalDateTimeOptions = {},
): string {
  const parsed = parseValidDate(value);
  if (!parsed) {
    return options.invalidFallback ?? "--:--";
  }

  const formatter = new Intl.DateTimeFormat(resolveLocale(options.locale), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: resolveTimeZone(options.timeZone),
  });

  return formatter.format(parsed);
}

export function formatOperationalDateTime(
  value: string | Date | null | undefined,
  options: OperationalDateTimeOptions = {},
): string {
  const parsed = parseValidDate(value);
  if (!parsed) {
    return options.invalidFallback ?? "—";
  }

  const formatter = new Intl.DateTimeFormat(resolveLocale(options.locale), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: resolveTimeZone(options.timeZone),
  });

  return formatter.format(parsed);
}

export function formatOperationalDate(
  value: string | Date | null | undefined,
  options: OperationalDateTimeOptions = {},
): string {
  const parsed = parseValidDate(value);
  if (!parsed) {
    return options.invalidFallback ?? "—";
  }

  const formatter = new Intl.DateTimeFormat(resolveLocale(options.locale), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: resolveTimeZone(options.timeZone),
  });

  return formatter.format(parsed);
}
