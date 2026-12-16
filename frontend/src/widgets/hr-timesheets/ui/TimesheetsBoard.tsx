"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type SyntheticEvent,
} from "react";
import {
  TIMESHEET_STATUS_META,
  TimesheetApiError,
  downloadTimesheetsCsv,
  fetchTimesheetsOverview,
  upsertTimesheetEntryRequest,
  validateTimesheetEntryRequest,
  type DriverTimesheetEntryItem,
  type TimesheetTenantContext,
  type TimesheetsOverviewData,
  type UnrecordedExpeditionItem,
} from "@entities/timesheet/api/index";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import type {
  OperationalRole,
  RoleDefinition,
} from "@features/demo-shell/model/roleConfig";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import {
  AppIcon,
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Skeleton,
} from "@shared/ui/atoms";
import {
  DataTableCard,
  type DataTableColumn,
  type SortDirection,
} from "@shared/ui/molecules/DataTableCard";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";
import "./hr-timesheets.css";

type TimesheetSortKey =
  "service_code" | "driver_name" | "overtime_minutes" | "status";

type ActiveTimesheetTarget =
  | {
      readonly kind: "expedition";
      readonly expedition: UnrecordedExpeditionItem;
    }
  | { readonly kind: "entry"; readonly entry: DriverTimesheetEntryItem }
  | null;

const DEMO_ORG_SLUG = "autocares-demo";

const TIMESHEET_COLUMNS: readonly DataTableColumn<TimesheetSortKey>[] = [
  { id: "service", label: "Servicio / Línea", sortKey: "service_code" },
  { id: "driver", label: "Conductor / Vehículo", sortKey: "driver_name" },
  { id: "schedule", label: "Horario real vs. plan" },
  {
    id: "supplements",
    label: "Excesos, nocturnidad y dietas",
    sortKey: "overtime_minutes",
  },
  { id: "status", label: "Estado", sortKey: "status" },
  { id: "actions", label: "Acciones", align: "right" },
];

const UTC_CLOCK_FORMATTER = new Intl.DateTimeFormat("es-ES", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

const DATE_LABEL_FORMATTER = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatUtcClock(isoDatetime: string): string {
  const parsed = new Date(isoDatetime);
  if (Number.isNaN(parsed.getTime())) {
    return "--:--";
  }
  return UTC_CLOCK_FORMATTER.format(parsed);
}

function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe === 0) {
    return "0m";
  }
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) {
    return `${minutes}m`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${minutes}m`;
}

function shiftIsoDate(isoDate: string, deltaDays: number): string | null {
  const [yearRaw, monthRaw, dayRaw] = isoDate.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return null;
  }
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return Number.isNaN(shifted.getTime())
    ? null
    : shifted.toISOString().slice(0, 10);
}

function formatServiceDateLabel(isoDate: string): string {
  if (!isoDate) {
    return t("common.loading");
  }
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  const formatted = DATE_LABEL_FORMATTER.format(parsed);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function buildIsoWindowFromClock(
  serviceDate: string,
  startClock: string,
  endClock: string,
): { readonly actualStartIso: string; readonly actualEndIso: string } {
  const actualStartIso = `${serviceDate}T${startClock}:00Z`;
  const isOvernight = endClock <= startClock;
  const endDate = isOvernight
    ? (shiftIsoDate(serviceDate, 1) ?? serviceDate)
    : serviceDate;
  const actualEndIso = `${endDate}T${endClock}:00Z`;
  return { actualStartIso, actualEndIso };
}

function triggerBrowserCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}

function compareTimesheetEntries(
  a: DriverTimesheetEntryItem,
  b: DriverTimesheetEntryItem,
  key: TimesheetSortKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  if (key === "overtime_minutes") {
    return (a.overtime_minutes - b.overtime_minutes) * factor;
  }
  return a[key].localeCompare(b[key], "es") * factor;
}

interface TimesheetsForbiddenViewProps {
  readonly roleDefinition: RoleDefinition;
  readonly isDemoMode: boolean;
  readonly errorMessage: string | null;
  readonly onSelectRole: (role: OperationalRole) => void;
}

function TimesheetsForbiddenView({
  roleDefinition,
  isDemoMode,
  errorMessage,
  onSelectRole,
}: Readonly<TimesheetsForbiddenViewProps>) {
  return (
    <div className="bw-timesheets">
      <Card
        as="section"
        variant="default"
        padding="lg"
        className="bw-timesheets__forbidden"
      >
        <div className="bw-timesheets__forbidden-badges">
          <Badge tone="danger" label={t("errors.forbiddenBadge")} />
          <Badge tone={roleDefinition.badgeTone} label={roleDefinition.label} />
        </div>

        <h1 className="bw-timesheets__forbidden-title">
          {t("timesheets.title")}
        </h1>

        <p className="bw-timesheets__forbidden-desc">
          {errorMessage ??
            "Solo Sub-inspección, RRHH y Financiero o Dirección tienen permiso timesheets:validate para picar horas reales y exportar nóminas."}
        </p>

        {isDemoMode ? (
          <div className="bw-timesheets__actions">
            <Button
              variant="primary"
              size="sm"
              onClick={() => onSelectRole("sub_inspector")}
            >
              Cambiar a Sub-inspección (Partes)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onSelectRole("hr_finance")}
            >
              Cambiar a RRHH y Financiero
            </Button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

interface TimesheetsKpiStripProps {
  readonly isLoading: boolean;
  readonly overview: TimesheetsOverviewData | null;
}

function TimesheetsKpiStrip({
  isLoading,
  overview,
}: Readonly<TimesheetsKpiStripProps>) {
  const entriesCount = overview?.entries_count ?? 0;
  const validatedCount = overview?.validated_count ?? 0;
  const pendingCount = overview?.pending_expeditions_count ?? 0;
  const overtimeMinutes = overview?.total_overtime_minutes ?? 0;
  const nightMinutes = overview?.total_night_minutes ?? 0;
  const allowances = overview?.total_allowances ?? 0;

  return (
    <section
      className="bw-timesheets__kpis"
      aria-label="Indicadores de picaje y suplementos"
    >
      <Card variant="default" padding="md" className="bw-timesheets__kpi-card">
        <span className="bw-timesheets__kpi-label">Partes registrados</span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <>
            <span className="bw-timesheets__kpi-value">
              {entriesCount} partes
            </span>
            <span className="bw-timesheets__kpi-meta">
              {validatedCount} validados RRHH
            </span>
          </>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-timesheets__kpi-card">
        <span className="bw-timesheets__kpi-label">Pendientes de picaje</span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <>
            <span
              className={cn(
                "bw-timesheets__kpi-value",
                pendingCount > 0 && "bw-timesheets__kpi-value--warning",
              )}
            >
              {pendingCount} servicios
            </span>
            <span className="bw-timesheets__kpi-meta">
              {pendingCount === 0
                ? "Todos los turnos picados"
                : "Expediciones asignadas sin parte"}
            </span>
          </>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-timesheets__kpi-card">
        <span className="bw-timesheets__kpi-label">Excesos acumulados</span>
        {isLoading ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <>
            <span className="bw-timesheets__kpi-value bw-timesheets__kpi-value--accent">
              {formatDurationMinutes(overtimeMinutes)}
            </span>
            <span className="bw-timesheets__kpi-meta">
              {overtimeMinutes} min sobre horario teórico
            </span>
          </>
        )}
      </Card>

      <Card variant="default" padding="md" className="bw-timesheets__kpi-card">
        <span className="bw-timesheets__kpi-label">Nocturnidad y dietas</span>
        {isLoading ? (
          <Skeleton width="7rem" height="2rem" />
        ) : (
          <>
            <span className="bw-timesheets__kpi-value">
              {formatDurationMinutes(nightMinutes)} · {allowances} d.
            </span>
            <span className="bw-timesheets__kpi-meta">
              Franja nocturna 22:00–06:00 y dietas
            </span>
          </>
        )}
      </Card>
    </section>
  );
}

interface PendingExpeditionsSectionProps {
  readonly expeditions: readonly UnrecordedExpeditionItem[];
  readonly selectedExpeditionId: string | null;
  readonly onRecord: (expedition: UnrecordedExpeditionItem) => void;
}

function PendingExpeditionsSection({
  expeditions,
  selectedExpeditionId,
  onRecord,
}: Readonly<PendingExpeditionsSectionProps>) {
  return (
    <Card
      as="section"
      variant="default"
      padding="md"
      className="bw-timesheets__pending-card"
      aria-label="Servicios pendientes de picaje"
    >
      <div className="bw-timesheets__pending-header">
        <div className="bw-timesheets__pending-title-row">
          <h2 className="bw-timesheets__pending-title">
            Servicios pendientes de picaje
          </h2>
          <Badge tone="warning" label={`${expeditions.length} sin parte`} />
        </div>
        <span className="bw-timesheets__pending-hint">
          Selecciona un servicio para registrar horas reales, excesos y dietas
        </span>
      </div>

      <div className="bw-timesheets__pending-list">
        {expeditions.map((exp) => {
          const isSelected = exp.id === selectedExpeditionId;
          const driverName = exp.driver?.full_name ?? "Conductor asignado";
          const busCode = exp.vehicle?.fleet_code ?? "Sin bus";

          return (
            <div
              key={exp.id}
              className={cn(
                "bw-timesheets__pending-item",
                isSelected && "bw-timesheets__pending-item--selected",
              )}
            >
              <div className="bw-timesheets__pending-info">
                <span className="bw-timesheets__cell-primary">
                  {exp.service_code} · {exp.line.line_code} {exp.line.name}
                </span>
                <span className="bw-timesheets__cell-meta">
                  {formatUtcClock(exp.planned_start)} –{" "}
                  {formatUtcClock(exp.planned_end)} · {driverName} ({busCode})
                </span>
              </div>

              <Button
                variant={isSelected ? "secondary" : "primary"}
                size="xs"
                onClick={() => onRecord(exp)}
              >
                {isSelected ? "Editando" : "Picar horas"}
              </Button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

interface TimesheetEditorDrawerProps {
  readonly tenant: TimesheetTenantContext;
  readonly target: Exclude<ActiveTimesheetTarget, null>;
  readonly onSaved: (saved: DriverTimesheetEntryItem) => void;
  readonly onClose: () => void;
}

function TimesheetEditorDrawer({
  tenant,
  target,
  onSaved,
  onClose,
}: Readonly<TimesheetEditorDrawerProps>) {
  const isEntry = target.kind === "entry";
  const isLockedValidated = isEntry && target.entry.status === "validated";

  const serviceCode = isEntry
    ? target.entry.service_code
    : target.expedition.service_code;
  const lineSummary = isEntry
    ? `${target.entry.line_code} · ${target.entry.line_name}`
    : `${target.expedition.line.line_code} · ${target.expedition.line.name}`;
  const serviceDate = isEntry
    ? target.entry.service_date
    : target.expedition.service_date;
  const driverSummary = isEntry
    ? `${target.entry.driver_name} (${target.entry.driver_code})`
    : `${target.expedition.driver?.full_name ?? "Conductor"} (${target.expedition.driver?.employee_code ?? ""})`;
  const plannedWindow = isEntry
    ? `${formatUtcClock(target.entry.planned_start)} – ${formatUtcClock(target.entry.planned_end)}`
    : `${formatUtcClock(target.expedition.planned_start)} – ${formatUtcClock(target.expedition.planned_end)}`;

  const [actualStartClock, setActualStartClock] = useState<string>(() =>
    formatUtcClock(
      isEntry ? target.entry.actual_start : target.expedition.planned_start,
    ),
  );
  const [actualEndClock, setActualEndClock] = useState<string>(() =>
    formatUtcClock(
      isEntry ? target.entry.actual_end : target.expedition.planned_end,
    ),
  );
  const [allowancesInput, setAllowancesInput] = useState<string>(() =>
    isEntry ? String(target.entry.allowance_count) : "0",
  );
  const [notesInput, setNotesInput] = useState<string>(() =>
    isEntry ? (target.entry.notes ?? "") : "",
  );
  const [submitAction, setSubmitAction] = useState<"draft" | "validate">(
    "draft",
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isOvernight =
    Boolean(actualStartClock) &&
    Boolean(actualEndClock) &&
    actualEndClock <= actualStartClock;

  async function handleFormSubmit(
    event: SyntheticEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    if (isLockedValidated || !actualStartClock || !actualEndClock) {
      return;
    }

    const parsedAllowances = Number.parseInt(allowancesInput, 10);
    if (
      Number.isNaN(parsedAllowances) ||
      parsedAllowances < 0 ||
      parsedAllowances > 4
    ) {
      setErrorMessage("El número de dietas debe estar entre 0 y 4.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const { actualStartIso, actualEndIso } = buildIsoWindowFromClock(
      serviceDate,
      actualStartClock,
      actualEndClock,
    );
    const trimmedNotes = notesInput.trim();

    try {
      const saved = await upsertTimesheetEntryRequest(tenant, {
        expedition_id: isEntry
          ? target.entry.expedition_id
          : target.expedition.id,
        actual_start: actualStartIso,
        actual_end: actualEndIso,
        allowance_count: parsedAllowances,
        notes: trimmedNotes.length > 0 ? trimmedNotes : null,
        validate_immediately: submitAction === "validate",
        expected_version: isEntry ? target.entry.version : null,
      });
      onSaved(saved);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof TimesheetApiError
          ? error.message
          : "No se pudo guardar el parte horario.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <SideDrawer
      title={`Picaje · ${serviceCode}`}
      subtitle={lineSummary}
      leading={<AppIcon name="clock" size={20} />}
      closeLabel="Cerrar panel de picaje horario"
      onClose={onClose}
    >
      <div className="bw-timesheets-drawer__summary">
        <div className="bw-timesheets-drawer__summary-head">
          <span className="bw-timesheets-drawer__summary-route">
            {driverSummary}
          </span>
          {isEntry ? (
            <Badge
              tone={TIMESHEET_STATUS_META[target.entry.status].tone}
              label={TIMESHEET_STATUS_META[target.entry.status].label}
            />
          ) : (
            <Badge tone="info" label="Nuevo parte" />
          )}
        </div>
        <p className="bw-timesheets-drawer__summary-meta">
          {serviceDate} · Horario teórico: {plannedWindow} UTC
        </p>
      </div>

      {isLockedValidated ? (
        <dl className="bw-timesheets-drawer__meta-list">
          <div className="bw-timesheets-drawer__meta-row">
            <dt>Horario real ejecutado</dt>
            <dd>
              {formatUtcClock(target.entry.actual_start)} –{" "}
              {formatUtcClock(target.entry.actual_end)} (
              {formatDurationMinutes(target.entry.actual_minutes)})
            </dd>
          </div>
          <div className="bw-timesheets-drawer__meta-row">
            <dt>Exceso de jornada</dt>
            <dd>{formatDurationMinutes(target.entry.overtime_minutes)}</dd>
          </div>
          <div className="bw-timesheets-drawer__meta-row">
            <dt>Nocturnidad (22:00–06:00)</dt>
            <dd>{formatDurationMinutes(target.entry.night_minutes)}</dd>
          </div>
          <div className="bw-timesheets-drawer__meta-row">
            <dt>Dietas devengadas</dt>
            <dd>{target.entry.allowance_count}</dd>
          </div>
          <div className="bw-timesheets-drawer__meta-row">
            <dt>Validado por</dt>
            <dd>{target.entry.validated_by_role ?? "RRHH"}</dd>
          </div>
          {target.entry.notes ? (
            <div className="bw-timesheets-drawer__meta-row">
              <dt>Observaciones</dt>
              <dd>{target.entry.notes}</dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <form
          className="bw-timesheets-drawer__form"
          onSubmit={(event) => void handleFormSubmit(event)}
        >
          <div className="bw-timesheets-drawer__pair">
            <Input
              label="Hora real salida"
              type="time"
              required
              value={actualStartClock}
              onChange={(event) => {
                setActualStartClock(event.target.value);
                setErrorMessage(null);
              }}
            />

            <Input
              label="Hora real llegada"
              type="time"
              required
              value={actualEndClock}
              helperText={
                isOvernight
                  ? "Turno nocturno: finaliza al día siguiente (+1 día)."
                  : undefined
              }
              onChange={(event) => {
                setActualEndClock(event.target.value);
                setErrorMessage(null);
              }}
            />
          </div>

          <Input
            label="Dietas devengadas (0 a 4)"
            type="number"
            min={0}
            max={4}
            required
            value={allowancesInput}
            helperText="La nocturnidad (22:00–06:00) y los excesos se calculan automáticamente."
            onChange={(event) => {
              setAllowancesInput(event.target.value);
              setErrorMessage(null);
            }}
          />

          <Input
            label="Observaciones de Sub-inspección"
            placeholder="Ej. Retraso en cabecera o relevo de turno"
            maxLength={400}
            value={notesInput}
            onChange={(event) => {
              setNotesInput(event.target.value);
              setErrorMessage(null);
            }}
          />

          {errorMessage ? (
            <div
              className="bw-timesheets__feedback bw-timesheets__feedback--danger"
              role="alert"
            >
              <span>{errorMessage}</span>
            </div>
          ) : null}

          <div className="bw-timesheets-drawer__actions">
            <Button
              variant="ghost"
              size="sm"
              disabled={isSubmitting}
              onClick={onClose}
            >
              {t("common.cancel")}
            </Button>

            <Button
              type="submit"
              variant="secondary"
              size="sm"
              isLoading={isSubmitting && submitAction === "draft"}
              disabled={isSubmitting}
              onClick={() => setSubmitAction("draft")}
            >
              Guardar borrador
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting && submitAction === "validate"}
              disabled={isSubmitting}
              onClick={() => setSubmitAction("validate")}
            >
              {t("timesheets.validateAction")}
            </Button>
          </div>
        </form>
      )}
    </SideDrawer>
  );
}

export function TimesheetsBoard() {
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();
  const [selectedDate, setSelectedDate] = useState<string | undefined>(
    undefined,
  );
  const [overview, setOverview] = useState<TimesheetsOverviewData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [query, setQuery] = useState<string>("");
  const [sortKey, setSortKey] = useState<TimesheetSortKey>("service_code");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [activeTarget, setActiveTarget] = useState<ActiveTimesheetTarget>(null);
  const [validatingEntryId, setValidatingEntryId] = useState<string | null>(
    null,
  );
  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false);

  const tenant = useMemo<TimesheetTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const loadOverview = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setErrorStatus(null);
      setErrorMessage(null);

      try {
        const data = await fetchTimesheetsOverview(
          tenant,
          selectedDate,
          signal,
        );
        setOverview(data);
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const isApiError = error instanceof TimesheetApiError;
        setOverview(null);
        setErrorStatus(isApiError ? error.status : null);
        setErrorMessage(
          isApiError ? error.message : t("errors.connectionFailed"),
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [tenant, selectedDate],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  const visibleEntries = useMemo(() => {
    const entries = overview?.entries ?? [];
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = normalizedQuery
      ? entries.filter((item) =>
          `${item.service_code} ${item.line_code} ${item.driver_name} ${item.driver_code} ${item.vehicle_code ?? ""}`
            .toLocaleLowerCase()
            .includes(normalizedQuery),
        )
      : entries;

    return [...filtered].sort((a, b) =>
      compareTimesheetEntries(a, b, sortKey, sortDirection),
    );
  }, [overview, query, sortKey, sortDirection]);

  const isDemoMode = session.demoOrgSlug === DEMO_ORG_SLUG;

  if (errorStatus === 403) {
    return (
      <TimesheetsForbiddenView
        roleDefinition={roleDefinition}
        isDemoMode={isDemoMode}
        errorMessage={errorMessage}
        onSelectRole={setActiveRole}
      />
    );
  }

  const activeServiceDate = selectedDate ?? overview?.service_date ?? "";
  const pendingExpeditions = overview?.unrecorded_expeditions ?? [];

  function handleSort(columnKey: TimesheetSortKey): void {
    if (sortKey === columnKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(columnKey);
    setSortDirection("asc");
  }

  function handleDateChange(nextDate: string | undefined): void {
    setActiveTarget(null);
    setFeedbackMessage(null);
    setSelectedDate(nextDate);
  }

  async function handleQuickValidate(
    entry: DriverTimesheetEntryItem,
  ): Promise<void> {
    setValidatingEntryId(entry.id);
    setErrorMessage(null);
    try {
      const validated = await validateTimesheetEntryRequest(tenant, entry.id, {
        expected_version: entry.version,
      });
      setFeedbackMessage(
        `Parte ${validated.service_code} (${validated.driver_name}) validado para nóminas.`,
      );
      await loadOverview();
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof TimesheetApiError
          ? error.message
          : "No se pudo validar el parte horario.",
      );
    } finally {
      setValidatingEntryId(null);
    }
  }

  async function handleExportCsv(validatedOnly: boolean): Promise<void> {
    setIsExportingCsv(true);
    setErrorMessage(null);
    try {
      const exported = await downloadTimesheetsCsv(tenant, {
        serviceDate: activeServiceDate || undefined,
        validatedOnly,
      });
      triggerBrowserCsvDownload(exported.csvContent, exported.filename);
      setFeedbackMessage(`Fichero exportado: ${exported.filename}`);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof TimesheetApiError
          ? error.message
          : "No se pudo descargar el CSV de nóminas.",
      );
    } finally {
      setIsExportingCsv(false);
    }
  }

  return (
    <div className="bw-timesheets">
      <header className="bw-timesheets__header">
        <div className="bw-timesheets__header-copy">
          <div className="bw-timesheets__title-row">
            <h1 className="bw-timesheets__title">{t("timesheets.title")}</h1>
            <Badge tone="neutral" label={session.demoOrgName} />
          </div>
          <p className="bw-timesheets__subtitle">
            Picaje de horas reales ejecutadas, cálculo de excesos y nocturnidad
            y validación cerrada para exportación a nóminas.
          </p>
        </div>

        <div className="bw-timesheets__actions">
          <Button
            variant="secondary"
            size="sm"
            isLoading={isExportingCsv}
            disabled={isLoading || (overview?.entries_count ?? 0) === 0}
            onClick={() => void handleExportCsv(false)}
          >
            <AppIcon name="download" size={14} />
            <span>{t("timesheets.exportCsv")}</span>
          </Button>
        </div>
      </header>

      <Card
        as="section"
        variant="default"
        padding="md"
        className="bw-timesheets__date-bar"
        aria-label="Selección de jornada para picaje RRHH"
      >
        <div className="bw-timesheets__date-heading">
          <div className="bw-timesheets__date-title-line">
            <AppIcon name="calendar" size={18} />
            <h2 className="bw-timesheets__date-title">
              Jornada de liquidación
            </h2>
            {activeServiceDate ? (
              <Badge tone="info" label={activeServiceDate} />
            ) : null}
          </div>
          <p className="bw-timesheets__date-label">
            {formatServiceDateLabel(activeServiceDate)}
          </p>
        </div>

        <div className="bw-timesheets__date-nav">
          <Button
            variant="secondary"
            size="sm"
            disabled={!activeServiceDate || isLoading}
            aria-label="Día anterior"
            onClick={() => {
              const prev = shiftIsoDate(activeServiceDate, -1);
              if (prev) {
                handleDateChange(prev);
              }
            }}
          >
            <AppIcon name="chevron-left" size={14} />
          </Button>

          <div className="bw-timesheets__date-input">
            <Input
              label="Fecha de liquidación"
              aria-label="Fecha de liquidación"
              type="date"
              controlSize="sm"
              fullWidth={false}
              value={activeServiceDate}
              onChange={(event) =>
                handleDateChange(event.target.value || undefined)
              }
            />
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={!activeServiceDate || isLoading}
            aria-label="Día siguiente"
            onClick={() => {
              const next = shiftIsoDate(activeServiceDate, 1);
              if (next) {
                handleDateChange(next);
              }
            }}
          >
            <AppIcon name="chevron" size={14} />
          </Button>

          {selectedDate !== undefined ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={isLoading}
              onClick={() => handleDateChange(undefined)}
            >
              {t("common.today")}
            </Button>
          ) : null}
        </div>
      </Card>

      <TimesheetsKpiStrip isLoading={isLoading} overview={overview} />

      {feedbackMessage ? (
        <output className="bw-timesheets__feedback bw-timesheets__feedback--success">
          <span className="bw-timesheets__feedback-copy">
            <AppIcon name="check" />
            <span>{feedbackMessage}</span>
          </span>
          <Button
            variant="borderless"
            size="xs"
            onClick={() => setFeedbackMessage(null)}
          >
            {t("common.close")}
          </Button>
        </output>
      ) : null}

      {errorMessage ? (
        <div
          className="bw-timesheets__feedback bw-timesheets__feedback--danger"
          role="alert"
        >
          <span className="bw-timesheets__feedback-copy">
            <AppIcon name="alert" />
            <span>{errorMessage}</span>
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => void loadOverview()}
          >
            {t("common.retry")}
          </Button>
        </div>
      ) : null}

      {!isLoading && pendingExpeditions.length > 0 ? (
        <PendingExpeditionsSection
          expeditions={pendingExpeditions}
          selectedExpeditionId={
            activeTarget?.kind === "expedition"
              ? activeTarget.expedition.id
              : null
          }
          onRecord={(expedition) =>
            setActiveTarget({ kind: "expedition", expedition })
          }
        />
      ) : null}

      <DataTableCard<TimesheetSortKey>
        title="Partes horarios de la jornada"
        subtitle="Comparativa entre turno planificado y ejecución real con trazabilidad para nóminas"
        titleBadge={
          <Badge
            tone="neutral"
            label={`${overview?.entries_count ?? 0} registros`}
          />
        }
        ariaLabel="Partes horarios registrados"
        columns={TIMESHEET_COLUMNS}
        sortKey={sortKey}
        sortDirection={sortDirection}
        onSort={handleSort}
        search={{
          label: "Buscar partes horarios",
          placeholder: "Servicio, línea, conductor o bus...",
          value: query,
          onChange: setQuery,
        }}
        isLoading={isLoading}
        isEmpty={visibleEntries.length === 0}
        emptyMessage="Todavía no hay partes horarios picados para esta jornada."
      >
        {visibleEntries.map((entry) => {
          const statusMeta = TIMESHEET_STATUS_META[entry.status];
          const isSelected =
            activeTarget?.kind === "entry" &&
            activeTarget.entry.id === entry.id;
          const isDraft = entry.status === "draft";

          return (
            <tr key={entry.id} aria-selected={isSelected || undefined}>
              <td>
                <div className="bw-timesheets__service-cell">
                  <span className="bw-timesheets__service-code">
                    {entry.service_code}
                  </span>
                  <span className="bw-timesheets__cell-copy">
                    <span className="bw-timesheets__cell-primary">
                      {entry.line_code} · {entry.line_name}
                    </span>
                    <span className="bw-timesheets__cell-meta">
                      Planificado: {formatUtcClock(entry.planned_start)} –{" "}
                      {formatUtcClock(entry.planned_end)} (
                      {formatDurationMinutes(entry.planned_minutes)})
                    </span>
                  </span>
                </div>
              </td>

              <td>
                <div className="bw-timesheets__driver-cell">
                  <Avatar kind="employee" />
                  <span className="bw-timesheets__cell-copy">
                    <span className="bw-timesheets__cell-primary">
                      {entry.driver_name}
                    </span>
                    <span className="bw-timesheets__cell-meta">
                      {entry.driver_code}
                      {entry.vehicle_code ? ` · ${entry.vehicle_code}` : ""}
                    </span>
                  </span>
                </div>
              </td>

              <td>
                <span className="bw-timesheets__cell-copy">
                  <span className="bw-timesheets__cell-primary">
                    {formatUtcClock(entry.actual_start)} –{" "}
                    {formatUtcClock(entry.actual_end)}
                  </span>
                  <span className="bw-timesheets__cell-meta">
                    Real: {formatDurationMinutes(entry.actual_minutes)}
                  </span>
                </span>
              </td>

              <td>
                <div className="bw-timesheets__supplements">
                  <Badge
                    tone={entry.overtime_minutes > 0 ? "warning" : "neutral"}
                    label={`+${formatDurationMinutes(entry.overtime_minutes)} extra`}
                  />
                  {entry.night_minutes > 0 ? (
                    <Badge
                      tone="info"
                      label={`${formatDurationMinutes(entry.night_minutes)} noct.`}
                    />
                  ) : null}
                  {entry.allowance_count > 0 ? (
                    <Badge
                      tone="success"
                      label={`${entry.allowance_count} ${entry.allowance_count === 1 ? "dieta" : "dietas"}`}
                    />
                  ) : null}
                </div>
              </td>

              <td>
                <Badge tone={statusMeta.tone} label={statusMeta.label} />
              </td>

              <td className="bw-data-table__cell--right">
                <div className="bw-timesheets__row-actions">
                  {isDraft ? (
                    <>
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() =>
                          setActiveTarget({ kind: "entry", entry })
                        }
                      >
                        {t("common.edit")}
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        isLoading={validatingEntryId === entry.id}
                        disabled={validatingEntryId !== null}
                        onClick={() => void handleQuickValidate(entry)}
                      >
                        Validar
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => setActiveTarget({ kind: "entry", entry })}
                    >
                      Detalle
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </DataTableCard>

      {activeTarget !== null ? (
        <TimesheetEditorDrawer
          key={
            activeTarget.kind === "entry"
              ? `${activeTarget.entry.id}-v${activeTarget.entry.version}`
              : activeTarget.expedition.id
          }
          tenant={tenant}
          target={activeTarget}
          onSaved={(saved) => {
            setActiveTarget(null);
            setFeedbackMessage(
              saved.status === "validated"
                ? `Parte ${saved.service_code} registrado y validado para RRHH.`
                : `Borrador guardado para ${saved.service_code}.`,
            );
            void loadOverview();
          }}
          onClose={() => setActiveTarget(null)}
        />
      ) : null}
    </div>
  );
}
