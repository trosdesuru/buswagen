"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  canPlanDispatch,
  type DispatchTenantContext,
  type LineScheduleTemplateItem,
  type RegularLineItem,
} from "@entities/dispatch/model/dispatchTypes";
import { useRegularLines } from "@entities/dispatch/model/useRegularLines";
import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import type {
  OperationalRole,
  RoleDefinition,
  StoredDemoSession,
} from "@features/demo-shell/model/roleConfig";
import { LineDetailsDrawer } from "@features/dispatch/ui/LineDetailsDrawer";
import { RegularLineCreateForm } from "@features/dispatch/ui/RegularLineCreateForm";
import { ScheduleTemplateCreateForm } from "@features/dispatch/ui/ScheduleTemplateCreateForm";
import { AppIcon, Badge, Button, Card, Skeleton } from "@shared/ui/atoms";
import {
  DataTableCard,
  type DataTableColumn,
  type SortDirection,
} from "@shared/ui/molecules/DataTableCard";
import { SideDrawer } from "@shared/ui/molecules/SideDrawer";
import "./services-board.css";

type ActiveServicesDrawer = "details" | "line" | "template" | null;
type LineSortKey = "line_code" | "default_depot" | "estimated_km";
type TemplateSortKey = "service_code" | "departure_time";

const LINE_COLUMNS: readonly DataTableColumn<LineSortKey>[] = [
  { id: "line", label: "Línea regular", sortKey: "line_code" },
  { id: "route", label: "Recorrido" },
  { id: "depot", label: "Cochera base", sortKey: "default_depot" },
  { id: "km", label: "Distancia", sortKey: "estimated_km", align: "right" },
  { id: "duration", label: "Duración", align: "right" },
  {
    id: "actions",
    label: "Detalles",
    align: "center",
    visuallyHidden: true,
  },
];

const TEMPLATE_COLUMNS: readonly DataTableColumn<TemplateSortKey>[] = [
  { id: "service", label: "Servicio", sortKey: "service_code" },
  { id: "schedule", label: "Horario", sortKey: "departure_time" },
  { id: "duration", label: "Duración", align: "right" },
  { id: "weekdays", label: "Días operativos" },
];

const WEEKDAY_SHORT_LABELS: Readonly<Record<string, string>> = {
  "1": "L",
  "2": "M",
  "3": "X",
  "4": "J",
  "5": "V",
  "6": "S",
  "7": "D",
};

function formatClock(rawTime: string): string {
  return rawTime.length >= 5 ? rawTime.slice(0, 5) : rawTime;
}

function parseMinutesOfDay(rawTime: string): number {
  const parts = rawTime.split(":");
  const hours = Number.parseInt(parts[0] ?? "0", 10);
  const minutes = Number.parseInt(parts[1] ?? "0", 10);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return 0;
  }
  return hours * 60 + minutes;
}

function formatDurationMinutes(totalMinutes: number): string {
  const safe = Math.max(0, totalMinutes);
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

function computeTemplateDuration(
  departureTime: string,
  arrivalTime: string,
): { readonly label: string; readonly isOvernight: boolean } {
  const start = parseMinutesOfDay(departureTime);
  const end = parseMinutesOfDay(arrivalTime);
  const isOvernight = end <= start;
  const totalMinutes = isOvernight ? end + 1440 - start : end - start;
  return {
    label: formatDurationMinutes(totalMinutes),
    isOvernight,
  };
}

function formatWeekdaysSummary(weekdaysCsv: string): string {
  const normalized = weekdaysCsv
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .join(",");

  if (normalized === "1,2,3,4,5,6,7") {
    return "Todos los días";
  }
  if (normalized === "1,2,3,4,5") {
    return "L – V (Laborables)";
  }
  if (normalized === "6,7") {
    return "S – D (Fin de semana)";
  }

  return normalized
    .split(",")
    .map((code) => WEEKDAY_SHORT_LABELS[code] ?? code)
    .join(", ");
}

function updateTableSort<T>(
  sortKey: T,
  columnKey: T,
  setSortKey: (nextKey: T) => void,
  setSortDirection: (
    nextDirection: SortDirection | ((previous: SortDirection) => SortDirection),
  ) => void,
): void {
  if (sortKey === columnKey) {
    setSortDirection((previous) => (previous === "asc" ? "desc" : "asc"));
    return;
  }
  setSortKey(columnKey);
  setSortDirection("asc");
}

function compareLines(
  a: RegularLineItem,
  b: RegularLineItem,
  key: LineSortKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  if (key === "estimated_km") {
    return (a.estimated_km - b.estimated_km) * factor;
  }
  return a[key].localeCompare(b[key], "es") * factor;
}

function compareTemplates(
  a: LineScheduleTemplateItem,
  b: LineScheduleTemplateItem,
  key: TemplateSortKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  return a[key].localeCompare(b[key], "es") * factor;
}

interface ServicesForbiddenViewProps {
  readonly roleDefinition: RoleDefinition;
  readonly errorMessage: string | null;
  readonly onSelectRole: (role: OperationalRole) => void;
}

function ServicesForbiddenView({
  roleDefinition,
  errorMessage,
  onSelectRole,
}: Readonly<ServicesForbiddenViewProps>) {
  return (
    <div className="bw-services-board">
      <Card
        variant="default"
        padding="lg"
        as="section"
        className="bw-services-board__forbidden"
      >
        <div className="bw-services-board__badges">
          <Badge tone="danger" label="Acceso restringido · RBAC 403" />
          <Badge tone={roleDefinition.badgeTone} label={roleDefinition.label} />
        </div>

        <h1 className="bw-services-board__forbidden-title">
          Tu perfil actual no tiene acceso al catálogo de líneas regulares
        </h1>

        <p className="bw-services-board__forbidden-desc">
          {errorMessage ??
            "El servidor multi-tenant ha bloqueado la consulta porque este rol carece del permiso dispatch:read."}
        </p>

        <div className="bw-services-board__actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => onSelectRole("traffic_manager")}
          >
            Cambiar a Jefatura de Tráfico
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSelectRole("inspector")}
          >
            Cambiar a Inspección (Solo lectura)
          </Button>
        </div>
      </Card>
    </div>
  );
}

interface ServicesHeaderBarProps {
  readonly session: StoredDemoSession;
  readonly roleDefinition: RoleDefinition;
  readonly canPlan: boolean;
  readonly hasSelectedLine: boolean;
  readonly activeDrawer: ActiveServicesDrawer;
  readonly onToggleDrawer: (target: "line" | "template") => void;
}

function ServicesHeaderBar({
  session,
  roleDefinition,
  canPlan,
  hasSelectedLine,
  activeDrawer,
  onToggleDrawer,
}: Readonly<ServicesHeaderBarProps>) {
  return (
    <header className="bw-services-board__header">
      <div className="bw-services-board__header-copy">
        <div className="bw-services-board__badges">
          <Badge
            tone={roleDefinition.badgeTone}
            label={`Rol: ${roleDefinition.label}`}
          />
          <Badge tone="neutral" label={session.demoOrgName} />
          <Badge
            tone={canPlan ? "success" : "info"}
            label={
              canPlan
                ? "Planificación: Lectura y Edición"
                : "Planificación: Solo Lectura"
            }
          />
        </div>

        <h1 className="bw-services-board__title">
          Líneas Regulares y Plantillas Horarias
        </h1>

        <p className="bw-services-board__subtitle">
          Configura las concesiones y turnos tipo de {session.demoOrgSlug} para
          generar expediciones diarias en Torre de Control.
        </p>
      </div>

      <div className="bw-services-board__actions">
        <Link
          href="/dispatch"
          className="bw-button bw-button--secondary bw-button--sm"
        >
          <AppIcon name="calendar" size={14} />
          <span>Ir a Torre de Control</span>
        </Link>

        {canPlan ? (
          <>
            <Button
              variant={activeDrawer === "line" ? "secondary" : "primary"}
              size="sm"
              onClick={() => onToggleDrawer("line")}
            >
              <AppIcon name="plus" size={14} />
              <span>
                {activeDrawer === "line" ? "Cerrar alta" : "Nueva línea"}
              </span>
            </Button>

            <Button
              variant={activeDrawer === "template" ? "secondary" : "primary"}
              size="sm"
              disabled={!hasSelectedLine}
              onClick={() => onToggleDrawer("template")}
            >
              <AppIcon name="plus" size={14} />
              <span>
                {activeDrawer === "template"
                  ? "Cerrar alta"
                  : "Nueva plantilla"}
              </span>
            </Button>
          </>
        ) : null}
      </div>
    </header>
  );
}

interface ServicesKpiStripProps {
  readonly isLoadingLines: boolean;
  readonly isLoadingTemplates: boolean;
  readonly linesCount: number;
  readonly depotsCount: number;
  readonly totalKm: number;
  readonly selectedLineCode: string | null;
  readonly selectedTemplatesCount: number;
}

function ServicesKpiStrip({
  isLoadingLines,
  isLoadingTemplates,
  linesCount,
  depotsCount,
  totalKm,
  selectedLineCode,
  selectedTemplatesCount,
}: Readonly<ServicesKpiStripProps>) {
  return (
    <section
      className="bw-services-board__kpis"
      aria-label="Indicadores de líneas y plantillas"
    >
      <Card
        variant="default"
        padding="md"
        className="bw-services-board__kpi-card"
      >
        <span className="bw-services-board__kpi-label">
          Líneas regulares activas
        </span>
        {isLoadingLines ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <span className="bw-services-board__kpi-value">
            {linesCount} líneas
          </span>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-services-board__kpi-card"
      >
        <span className="bw-services-board__kpi-label">
          {selectedLineCode
            ? `Plantillas en ${selectedLineCode}`
            : "Plantillas en línea activa"}
        </span>
        {isLoadingLines || isLoadingTemplates ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <span className="bw-services-board__kpi-value bw-services-board__kpi-value--accent">
            {selectedTemplatesCount} turnos
          </span>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-services-board__kpi-card"
      >
        <span className="bw-services-board__kpi-label">Cocheras cubiertas</span>
        {isLoadingLines ? (
          <Skeleton width="5rem" height="2rem" />
        ) : (
          <span className="bw-services-board__kpi-value">
            {depotsCount} cocheras
          </span>
        )}
      </Card>

      <Card
        variant="default"
        padding="md"
        className="bw-services-board__kpi-card"
      >
        <span className="bw-services-board__kpi-label">
          Red estimada acumulada
        </span>
        {isLoadingLines ? (
          <Skeleton width="6rem" height="2rem" />
        ) : (
          <span className="bw-services-board__kpi-value">
            {totalKm.toFixed(1)} km
          </span>
        )}
      </Card>
    </section>
  );
}

interface RegularLinesDataTableProps {
  readonly lines: readonly RegularLineItem[];
  readonly selectedLineId: string | null;
  readonly isLoading: boolean;
  readonly onInspectLine: (lineId: string) => void;
}

function RegularLinesDataTable({
  lines,
  selectedLineId,
  isLoading,
  onInspectLine,
}: Readonly<RegularLinesDataTableProps>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<LineSortKey>("line_code");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  function handleSort(columnKey: LineSortKey): void {
    updateTableSort(sortKey, columnKey, setSortKey, setSortDirection);
  }

  const visibleLines = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    const filtered = normalized
      ? lines.filter((line) =>
          `${line.line_code} ${line.name} ${line.origin} ${line.destination} ${line.default_depot}`
            .toLocaleLowerCase()
            .includes(normalized),
        )
      : lines;

    return [...filtered].sort((a, b) =>
      compareLines(a, b, sortKey, sortDirection),
    );
  }, [lines, query, sortKey, sortDirection]);

  return (
    <DataTableCard<LineSortKey>
      title="Catálogo de Líneas Regulares"
      subtitle="Selecciona una línea para consultar sus horarios, turnos y expediciones del día"
      titleBadge={<Badge tone="neutral" label={`${lines.length} activas`} />}
      columns={LINE_COLUMNS}
      sortKey={sortKey}
      sortDirection={sortDirection}
      onSort={handleSort}
      search={{
        label: "Buscar líneas regulares",
        placeholder: "Código, ruta o cochera...",
        value: query,
        onChange: setQuery,
      }}
      isLoading={isLoading}
      isEmpty={visibleLines.length === 0}
      emptyMessage="No hay líneas regulares que coincidan con la búsqueda."
    >
      {visibleLines.map((line) => {
        const isSelected = line.id === selectedLineId;
        return (
          <tr key={line.id} aria-selected={isSelected || undefined}>
            <td>
              <div className="bw-services-board__line-cell">
                <span
                  className="bw-services-board__line-icon"
                  aria-hidden="true"
                >
                  <AppIcon name="services" size={18} />
                </span>
                <span className="bw-services-board__cell-copy">
                  <Button
                    variant="ghost"
                    size="xs"
                    className="bw-services-board__line-btn"
                    onClick={() => onInspectLine(line.id)}
                  >
                    {line.line_code}
                  </Button>
                  <span className="bw-services-board__cell-meta">
                    {line.name}
                  </span>
                </span>
              </div>
            </td>
            <td>
              <span className="bw-services-board__cell-copy">
                <span className="bw-services-board__cell-primary">
                  {line.origin}
                </span>
                <span className="bw-services-board__cell-meta">
                  → {line.destination}
                </span>
              </span>
            </td>
            <td>{line.default_depot}</td>
            <td className="bw-data-table__cell--right bw-services-board__num">
              {line.estimated_km.toFixed(1)} km
            </td>
            <td className="bw-data-table__cell--right bw-services-board__num">
              {formatDurationMinutes(line.estimated_minutes)}
            </td>
            <td className="bw-data-table__cell--center">
              <Button
                variant="dots-vertical"
                size="sm"
                onClick={() => onInspectLine(line.id)}
                aria-label={`Ver detalles de ${line.line_code}`}
              />
            </td>
          </tr>
        );
      })}
    </DataTableCard>
  );
}

interface ScheduleTemplatesDataTableProps {
  readonly selectedLine: RegularLineItem | null;
  readonly templates: readonly LineScheduleTemplateItem[];
  readonly isLoading: boolean;
  readonly errorMessage: string | null;
  readonly canPlan: boolean;
  readonly onOpenCreateTemplate: () => void;
  readonly onRetry: () => void;
}

function ScheduleTemplatesDataTable({
  selectedLine,
  templates,
  isLoading,
  errorMessage,
  canPlan,
  onOpenCreateTemplate,
  onRetry,
}: Readonly<ScheduleTemplatesDataTableProps>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<TemplateSortKey>("departure_time");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  function handleSort(columnKey: TemplateSortKey): void {
    updateTableSort(sortKey, columnKey, setSortKey, setSortDirection);
  }

  const visibleTemplates = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    const filtered = normalized
      ? templates.filter((item) =>
          `${item.service_code} ${formatWeekdaysSummary(item.weekdays)}`
            .toLocaleLowerCase()
            .includes(normalized),
        )
      : templates;

    return [...filtered].sort((a, b) =>
      compareTemplates(a, b, sortKey, sortDirection),
    );
  }, [templates, query, sortKey, sortDirection]);

  const tableTitle = selectedLine
    ? `Plantillas horarias · ${selectedLine.line_code}`
    : "Plantillas horarias";
  const tableSubtitle = selectedLine
    ? `${selectedLine.origin} → ${selectedLine.destination}`
    : "Selecciona una línea regular para ver sus turnos programados";

  return (
    <DataTableCard<TemplateSortKey>
      title={tableTitle}
      subtitle={tableSubtitle}
      titleBadge={
        selectedLine ? (
          <Badge tone="info" label={`${templates.length} servicios`} />
        ) : null
      }
      columns={TEMPLATE_COLUMNS}
      sortKey={sortKey}
      sortDirection={sortDirection}
      onSort={handleSort}
      search={{
        label: "Buscar plantillas horarias",
        placeholder: "Código de servicio o días...",
        value: query,
        onChange: setQuery,
      }}
      actions={
        canPlan && selectedLine ? (
          <Button variant="secondary" size="sm" onClick={onOpenCreateTemplate}>
            <AppIcon name="plus" size={14} />
            <span>Añadir turno</span>
          </Button>
        ) : null
      }
      isLoading={isLoading}
      isEmpty={!errorMessage && visibleTemplates.length === 0}
      emptyMessage={
        selectedLine
          ? "Esta línea todavía no tiene plantillas horarias registradas."
          : "Selecciona una línea para consultar sus plantillas."
      }
    >
      {errorMessage ? (
        <tr>
          <td colSpan={TEMPLATE_COLUMNS.length}>
            <div className="bw-services-board__error-banner" role="alert">
              <span>{errorMessage}</span>
              <Button variant="ghost" size="sm" onClick={onRetry}>
                Reintentar
              </Button>
            </div>
          </td>
        </tr>
      ) : (
        visibleTemplates.map((template) => {
          const duration = computeTemplateDuration(
            template.departure_time,
            template.arrival_time,
          );
          return (
            <tr key={template.id}>
              <td className="bw-services-board__cell-primary bw-services-board__num">
                {template.service_code}
              </td>
              <td className="bw-services-board__num">
                <span className="bw-services-board__schedule-row">
                  <span>
                    {formatClock(template.departure_time)} –{" "}
                    {formatClock(template.arrival_time)}
                  </span>
                  {duration.isOvernight ? (
                    <Badge tone="warning" label="+1 día" />
                  ) : null}
                </span>
              </td>
              <td className="bw-data-table__cell--right bw-services-board__num">
                {duration.label}
              </td>
              <td>
                <Badge
                  tone="neutral"
                  label={formatWeekdaysSummary(template.weekdays)}
                />
              </td>
            </tr>
          );
        })
      )}
    </DataTableCard>
  );
}

interface ServicesSidePanelProps {
  readonly activeDrawer: Exclude<ActiveServicesDrawer, null>;
  readonly tenant: DispatchTenantContext;
  readonly selectedLine: RegularLineItem | null;
  readonly templates: readonly LineScheduleTemplateItem[];
  readonly isLoadingTemplates: boolean;
  readonly canPlan: boolean;
  readonly onSwitchToCreateTemplate: () => void;
  readonly onLineCreated: (created: RegularLineItem) => void;
  readonly onTemplateCreated: (created: LineScheduleTemplateItem) => void;
  readonly onClose: () => void;
}

function ServicesSidePanel({
  activeDrawer,
  tenant,
  selectedLine,
  templates,
  isLoadingTemplates,
  canPlan,
  onSwitchToCreateTemplate,
  onLineCreated,
  onTemplateCreated,
  onClose,
}: Readonly<ServicesSidePanelProps>) {
  if (activeDrawer === "line" && canPlan) {
    return (
      <SideDrawer
        title="Nueva Línea Regular"
        subtitle={`Organización: ${tenant.orgSlug}`}
        leading={<AppIcon name="services" size={20} />}
        closeLabel="Cerrar alta de línea regular"
        onClose={onClose}
      >
        <RegularLineCreateForm
          tenant={tenant}
          onCreated={onLineCreated}
          onCancel={onClose}
        />
      </SideDrawer>
    );
  }

  if (activeDrawer === "template" && canPlan && selectedLine) {
    return (
      <SideDrawer
        title={`Nueva Plantilla · ${selectedLine.line_code}`}
        subtitle={selectedLine.name}
        leading={<AppIcon name="calendar" size={20} />}
        closeLabel="Cerrar alta de plantilla horaria"
        onClose={onClose}
      >
        <ScheduleTemplateCreateForm
          key={selectedLine.id}
          tenant={tenant}
          line={selectedLine}
          onCreated={onTemplateCreated}
          onCancel={onClose}
        />
      </SideDrawer>
    );
  }

  if (activeDrawer === "details" && selectedLine) {
    return (
      <LineDetailsDrawer
        key={selectedLine.id}
        tenant={tenant}
        line={selectedLine}
        templates={templates}
        isLoadingTemplates={isLoadingTemplates}
        canPlan={canPlan}
        onAddTemplate={onSwitchToCreateTemplate}
        onClose={onClose}
      />
    );
  }

  return null;
}

export function ServicesBoard() {
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();
  const [activeDrawer, setActiveDrawer] = useState<ActiveServicesDrawer>(null);

  const tenant = useMemo<DispatchTenantContext>(
    () => ({
      orgSlug: session.demoOrgSlug,
      role: activeRole,
    }),
    [session.demoOrgSlug, activeRole],
  );

  const {
    lines,
    isLoadingLines,
    errorStatus,
    errorMessage,
    selectedLineId,
    selectedLine,
    templates,
    isLoadingTemplates,
    templatesError,
    selectLine,
    reloadLines,
    reloadTemplates,
    appendLine,
    appendTemplate,
  } = useRegularLines(tenant);

  const canPlan = canPlanDispatch(activeRole);

  useEffect(() => {
    if (!canPlan && (activeDrawer === "line" || activeDrawer === "template")) {
      setActiveDrawer(null);
    }
  }, [canPlan, activeDrawer]);

  if (errorStatus === 403) {
    return (
      <ServicesForbiddenView
        roleDefinition={roleDefinition}
        errorMessage={errorMessage}
        onSelectRole={setActiveRole}
      />
    );
  }

  const depotsCount = new Set(lines.map((line) => line.default_depot)).size;
  const totalKm = lines.reduce((sum, line) => sum + line.estimated_km, 0);
  const showReadOnlyNotice = !canPlan && !isLoadingLines && !errorMessage;

  function handleToggleCreateDrawer(target: "line" | "template"): void {
    setActiveDrawer((prev) => (prev === target ? null : target));
  }

  function handleInspectLine(lineId: string): void {
    selectLine(lineId);
    setActiveDrawer("details");
  }

  return (
    <div className="bw-services-board">
      <ServicesHeaderBar
        session={session}
        roleDefinition={roleDefinition}
        canPlan={canPlan}
        hasSelectedLine={selectedLine !== null}
        activeDrawer={activeDrawer}
        onToggleDrawer={handleToggleCreateDrawer}
      />

      {showReadOnlyNotice ? (
        <output className="bw-services-board__notice">
          <p className="bw-services-board__notice-text">
            Estás consultando el catálogo de líneas en modo{" "}
            <strong>solo lectura ({roleDefinition.label})</strong>. Para crear
            líneas regulares o nuevas plantillas horarias, cambia al perfil de{" "}
            <strong>Jefatura de Tráfico</strong> o{" "}
            <strong>Dirección / Admin</strong>.
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setActiveRole("traffic_manager")}
          >
            Activar modo planificación (Tráfico)
          </Button>
        </output>
      ) : null}

      {errorMessage ? (
        <div className="bw-services-board__error-banner" role="alert">
          <span>{errorMessage}</span>
          <Button variant="ghost" size="sm" onClick={() => void reloadLines()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      <ServicesKpiStrip
        isLoadingLines={isLoadingLines}
        isLoadingTemplates={isLoadingTemplates}
        linesCount={lines.length}
        depotsCount={depotsCount}
        totalKm={totalKm}
        selectedLineCode={selectedLine?.line_code ?? null}
        selectedTemplatesCount={templates.length}
      />

      <section
        className="bw-services-board__grid"
        aria-label="Catálogo de líneas regulares y plantillas horarias"
      >
        <RegularLinesDataTable
          lines={lines}
          selectedLineId={selectedLineId}
          isLoading={isLoadingLines}
          onInspectLine={handleInspectLine}
        />

        <ScheduleTemplatesDataTable
          selectedLine={selectedLine}
          templates={templates}
          isLoading={isLoadingLines || isLoadingTemplates}
          errorMessage={templatesError}
          canPlan={canPlan}
          onOpenCreateTemplate={() => setActiveDrawer("template")}
          onRetry={() => void reloadTemplates()}
        />
      </section>

      {activeDrawer !== null ? (
        <ServicesSidePanel
          activeDrawer={activeDrawer}
          tenant={tenant}
          selectedLine={selectedLine}
          templates={templates}
          isLoadingTemplates={isLoadingTemplates}
          canPlan={canPlan}
          onSwitchToCreateTemplate={() => setActiveDrawer("template")}
          onLineCreated={(created) => {
            appendLine(created);
            setActiveDrawer("details");
          }}
          onTemplateCreated={(created) => {
            appendTemplate(created);
            setActiveDrawer("details");
          }}
          onClose={() => setActiveDrawer(null)}
        />
      ) : null}
    </div>
  );
}
