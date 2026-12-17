import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import { AppIcon, Avatar, Badge, Button } from "../atoms";
import {
  BoardHeaderBar,
  DataTableCard,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  ForbiddenStateView,
  KpiStrip,
  Modal,
  SideDrawer,
  type DataTableColumn,
} from "./index";
import { isTopOverlay, pushOverlay } from "./overlay";

const SAMPLE_COLUMNS: readonly DataTableColumn<"code">[] = [
  { id: "code", label: "Servicio", sortKey: "code" },
  { id: "status", label: "Estado", align: "right" },
];

describe("shared/ui/organisms/overlay (pila LIFO compartida)", () => {
  it("mantiene el orden LIFO para que solo el overlay superior capture Escape", () => {
    const popDrawer = pushOverlay("drawer-1");
    expect(isTopOverlay("drawer-1")).toBe(true);

    const popModal = pushOverlay("modal-1");
    expect(isTopOverlay("drawer-1")).toBe(false);
    expect(isTopOverlay("modal-1")).toBe(true);

    const popMenu = pushOverlay("menu-1");
    expect(isTopOverlay("modal-1")).toBe(false);
    expect(isTopOverlay("menu-1")).toBe(true);

    popMenu();
    expect(isTopOverlay("modal-1")).toBe(true);

    popModal();
    expect(isTopOverlay("drawer-1")).toBe(true);

    popDrawer();
    expect(isTopOverlay("drawer-1")).toBe(false);
  });

  it("permite retirar un overlay intermedio y hace idempotente la limpieza", () => {
    const popFirst = pushOverlay("first");
    const popSecond = pushOverlay("second");

    popFirst();
    popFirst();
    expect(isTopOverlay("second")).toBe(true);

    popSecond();
    expect(isTopOverlay("second")).toBe(false);
  });
});

describe("shared/ui/organisms (A3.1a: Modal accesible)", () => {
  it("renderiza <dialog> con aria-modal, aria-labelledby, aria-describedby, slots y cierre i18n", () => {
    const html = renderToStaticMarkup(
      <Modal
        title="Reportar incidencia"
        subtitle="Registra un parte en tiempo real."
        leading={<AppIcon name="alert" size={18} />}
        size="lg"
        footer={
          <Button variant="primary" size="sm">
            Guardar
          </Button>
        }
        onClose={() => undefined}
      >
        <p>Formulario de incidencia</p>
      </Modal>,
    );

    expect(html).toMatch(/^<dialog\b/);
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('class="bw-modal bw-modal--lg"');
    expect(html).toContain("Reportar incidencia");
    expect(html).toContain("Registra un parte en tiempo real.");
    expect(html).toContain("Formulario de incidencia");
    expect(html).toContain("Guardar");
    expect(html).toContain(`aria-label="${t("common.close")}"`);

    const titleIdMatch = html.match(/id="([^"]+-title)"/);
    const subtitleIdMatch = html.match(/id="([^"]+-subtitle)"/);
    expect(titleIdMatch).not.toBeNull();
    expect(subtitleIdMatch).not.toBeNull();
    if (titleIdMatch?.[1]) {
      expect(html).toContain(`aria-labelledby="${titleIdMatch[1]}"`);
    }
    if (subtitleIdMatch?.[1]) {
      expect(html).toContain(`aria-describedby="${subtitleIdMatch[1]}"`);
    }
  });

  it("omite el marcado cuando open=false y deshabilita el cierre cuando closeDisabled=true", () => {
    const closedHtml = renderToStaticMarkup(
      <Modal open={false} title="Oculto" onClose={() => undefined}>
        Contenido
      </Modal>,
    );
    expect(closedHtml).toBe("");

    const lockedHtml = renderToStaticMarkup(
      <Modal
        title="Guardando cambios"
        closeDisabled
        closeLabel="Cerrar diálogo"
        onClose={() => undefined}
      >
        Procesando
      </Modal>,
    );
    expect(lockedHtml).toContain('aria-label="Cerrar diálogo"');
    expect(lockedHtml).toContain("disabled");
  });
});

describe("shared/ui/organisms (A3.1b: SideDrawer y DropdownMenu endurecidos)", () => {
  it("SideDrawer renderiza <aside> con clases .bw-card.bw-side-drawer, vínculos ARIA y cierre i18n", () => {
    const html = renderToStaticMarkup(
      <SideDrawer
        title="Elena Morales"
        subtitle={<span>COND-004 · Permiso D</span>}
        leading={<Avatar kind="employee" size="lg" />}
        footer={
          <Button variant="secondary" size="sm">
            Cerrar
          </Button>
        }
        onClose={() => undefined}
      >
        <p>Ficha de servicios asignados</p>
      </SideDrawer>,
    );

    expect(html).toMatch(/^<aside\b/);
    expect(html).toContain(
      'class="bw-card bw-card--elevated bw-card--pad-none bw-side-drawer"',
    );
    expect(html).toContain("bw-side-drawer__focus-shell");
    expect(html).toContain("Elena Morales");
    expect(html).toContain("COND-004 · Permiso D");
    expect(html).toContain("Ficha de servicios asignados");
    expect(html).toContain(`aria-label="${t("common.close")}"`);

    const titleIdMatch = html.match(/id="([^"]+-title)"/);
    const subtitleIdMatch = html.match(/id="([^"]+-subtitle)"/);
    expect(titleIdMatch).not.toBeNull();
    expect(subtitleIdMatch).not.toBeNull();
    if (titleIdMatch?.[1]) {
      expect(html).toContain(`aria-labelledby="${titleIdMatch[1]}"`);
    }
    if (subtitleIdMatch?.[1]) {
      expect(html).toContain(`aria-describedby="${subtitleIdMatch[1]}"`);
    }
  });

  it("SideDrawer respeta open=false, ariaLabel explícito y closeDisabled", () => {
    const closedHtml = renderToStaticMarkup(
      <SideDrawer open={false} title="Oculto" onClose={() => undefined}>
        Contenido
      </SideDrawer>,
    );
    expect(closedHtml).toBe("");

    const lockedHtml = renderToStaticMarkup(
      <SideDrawer
        title="Relevo en curso"
        ariaLabel="Panel de relevo en curso"
        closeLabel="Bloquear cierre"
        closeDisabled
        onClose={() => undefined}
      >
        Enviando mutación
      </SideDrawer>,
    );
    expect(lockedHtml).toContain('aria-label="Panel de relevo en curso"');
    expect(lockedHtml).not.toContain("aria-labelledby=");
    expect(lockedHtml).toContain('aria-label="Bloquear cierre"');
    expect(lockedHtml).toContain("disabled");
  });

  it("DropdownMenu cerrado expone aria-haspopup y aria-expanded='false' sin montar el menú", () => {
    const html = renderToStaticMarkup(
      <DropdownMenu>
        <DropdownMenuTrigger ariaLabel="Abrir perfil">
          Perfil
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Editar perfil</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("aria-controls=");
    expect(html).not.toContain('role="menu"');
    expect(html).not.toContain("Editar perfil");
  });

  it("DropdownMenu abierto vincula trigger y menú, usa AppIcon en checked y soporta enlaces, destructivo y disabled", () => {
    const html = renderToStaticMarkup(
      <DropdownMenu open>
        <DropdownMenuTrigger ariaLabel="Abrir menú operativo">
          Marc Serra
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end">
          <DropdownMenuLabel>Cambiar rol</DropdownMenuLabel>
          <DropdownMenuItem checked icon={<AppIcon name="profile" size={14} />}>
            Jefatura de Tráfico
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem href="/" destructive>
            Salir a inicio
          </DropdownMenuItem>
          <DropdownMenuItem disabled>Acción bloqueada</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('role="menu"');
    expect(html).toContain(
      'class="bw-dropdown__content bw-dropdown__content--top bw-dropdown__content--align-end"',
    );
    expect(html).toContain('role="menuitem"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain("bw-dropdown__item--checked");
    expect(html).toContain("bw-app-icon bw-dropdown__item-check");
    expect(html).toContain('href="/"');
    expect(html).toContain("bw-dropdown__item--destructive");
    expect(html).toContain("disabled");
    expect(html).toContain("bw-dropdown__separator");

    const triggerIdMatch = html.match(/id="([^"]+-trigger)"/);
    const menuIdMatch = html.match(/id="([^"]+-menu)"/);
    expect(triggerIdMatch).not.toBeNull();
    expect(menuIdMatch).not.toBeNull();
    if (triggerIdMatch?.[1] && menuIdMatch?.[1]) {
      expect(html).toContain(`aria-controls="${menuIdMatch[1]}"`);
      expect(html).toContain(`aria-labelledby="${triggerIdMatch[1]}"`);
    }
  });
});

describe("shared/ui/organisms (A3.2a: DataTableCard paginada y KpiStrip)", () => {
  it("DataTableCard acota los nodos DOM renderizados por página y muestra el rango i18n", () => {
    const rows = Array.from({ length: 12 }, (_, index) => (
      <tr key={`row-${index + 1}`}>
        <td>SRV-{index + 1}</td>
        <td className="bw-data-table__cell--right">Operativo</td>
      </tr>
    ));

    const html = renderToStaticMarkup(
      <DataTableCard
        title="Expediciones"
        columns={SAMPLE_COLUMNS}
        sortKey="code"
        sortDirection="asc"
        onSort={() => undefined}
        pageSize={5}
      >
        {rows}
      </DataTableCard>,
    );

    expect(html).toContain("SRV-1");
    expect(html).toContain("SRV-5");
    expect(html).not.toContain("SRV-6");
    expect(html).toContain(`aria-label="${t("pagination.navigationLabel")}"`);
    expect(html).toContain(
      t("pagination.showingRange", { start: 1, end: 5, total: 12 }),
    );
    expect(html).toContain(t("pagination.pageOf", { page: 1, totalPages: 3 }));
  });

  it("DataTableCard acota páginas fuera de rango y soporta paginación controlada por servidor", () => {
    const rows = Array.from({ length: 7 }, (_, index) => (
      <tr key={`row-${index + 1}`}>
        <td>BUS-{index + 1}</td>
        <td>Activo</td>
      </tr>
    ));

    const clampedHtml = renderToStaticMarkup(
      <DataTableCard
        title="Flota"
        columns={SAMPLE_COLUMNS}
        pageSize={5}
        page={99}
      >
        {rows}
      </DataTableCard>,
    );
    expect(clampedHtml).toContain("BUS-6");
    expect(clampedHtml).toContain("BUS-7");
    expect(clampedHtml).not.toContain("BUS-5");
    expect(clampedHtml).toContain(
      t("pagination.pageOf", { page: 2, totalPages: 2 }),
    );

    const serverSliceHtml = renderToStaticMarkup(
      <DataTableCard
        title="Histórico"
        columns={SAMPLE_COLUMNS}
        pageSize={25}
        page={2}
        totalItems={60}
      >
        <tr>
          <td>REG-26</td>
          <td>Validado</td>
        </tr>
      </DataTableCard>,
    );
    expect(serverSliceHtml).toContain("REG-26");
    expect(serverSliceHtml).toContain(
      t("pagination.showingRange", { start: 26, end: 50, total: 60 }),
    );
    expect(serverSliceHtml).toContain(
      t("pagination.pageOf", { page: 2, totalPages: 3 }),
    );
  });

  it("DataTableCard renderiza EmptyState con fallback i18n, estado de carga aria-busy y oculta paginación cuando no aplica", () => {
    const emptyHtml = renderToStaticMarkup(
      <DataTableCard title="Vacía" columns={SAMPLE_COLUMNS} isEmpty>
        {null}
      </DataTableCard>,
    );
    expect(emptyHtml).toContain("bw-empty-state");
    expect(emptyHtml).toContain(t("common.emptyDefault"));
    expect(emptyHtml).not.toContain("bw-data-table-card__pagination");

    const loadingHtml = renderToStaticMarkup(
      <DataTableCard
        title="Cargando"
        columns={SAMPLE_COLUMNS}
        isLoading
        skeletonRows={3}
      >
        {null}
      </DataTableCard>,
    );
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain("bw-skeleton");
    expect(loadingHtml).not.toContain("<table");
  });

  it("KpiStrip aplica columnas responsivas, aria-label y propaga isLoading a las KpiCard", () => {
    const loadedHtml = renderToStaticMarkup(
      <KpiStrip
        ariaLabel="Indicadores de incidencias"
        columns={3}
        items={[
          { id: "open", label: "Abiertas", value: 2, tone: "danger" },
          { id: "progress", label: "En gestión", value: 1, tone: "warning" },
          { id: "resolved", label: "Resueltas", value: 9, tone: "success" },
        ]}
      />,
    );
    expect(loadedHtml).toContain('aria-label="Indicadores de incidencias"');
    expect(loadedHtml).toContain("bw-kpi-strip bw-kpi-strip--cols-3");
    expect(loadedHtml).toContain("bw-kpi-card__value--danger");
    expect(loadedHtml).toContain("Resueltas");

    const loadingHtml = renderToStaticMarkup(
      <KpiStrip
        ariaLabel="Indicadores de flota"
        isLoading
        items={[{ id: "total", label: "Total", value: 42 }]}
      />,
    );
    expect(loadingHtml).toContain("bw-kpi-strip--cols-4");
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain("bw-skeleton");
  });
});

describe("shared/ui/organisms (A3.2b: BoardHeaderBar y ForbiddenStateView)", () => {
  it("BoardHeaderBar renderiza <header> con <h1>, subtítulo, badges, acciones y toolbar opcional", () => {
    const html = renderToStaticMarkup(
      <BoardHeaderBar
        title="Torre de Control · Autocares Demo S.L."
        subtitle="Supervisión de expediciones en tiempo real."
        badges={<Badge tone="danger" label="2 abiertas" />}
        actions={
          <Button variant="primary" size="sm">
            Nueva expedición
          </Button>
        }
        toolbar={<div>Barra de jornada</div>}
      />,
    );

    expect(html).toContain("bw-board-header-wrap");
    expect(html).toContain("<header");
    expect(html).toContain('<h1 class="bw-board-header__title">');
    expect(html).toContain("Torre de Control · Autocares Demo S.L.");
    expect(html).toContain("Supervisión de expediciones en tiempo real.");
    expect(html).toContain("2 abiertas");
    expect(html).toContain("Nueva expedición");
    expect(html).toContain("Barra de jornada");
  });

  it("ForbiddenStateView usa defaults i18n, soporta headingLevel y slots sin escalado de rol embebido", () => {
    const defaultHtml = renderToStaticMarkup(
      <ForbiddenStateView title="Acceso denegado a Flota" />,
    );
    expect(defaultHtml).toContain('<h1 class="bw-forbidden-state__title">');
    expect(defaultHtml).toContain("Acceso denegado a Flota");
    expect(defaultHtml).toContain(t("errors.forbiddenBadge"));
    expect(defaultHtml).toContain(t("errors.forbiddenDefault"));

    const customHtml = renderToStaticMarkup(
      <ForbiddenStateView
        headingLevel="h2"
        title="Sin permisos de validación"
        description="Contacta con administración."
        badgeLabel="RBAC 403"
        roleBadge={<Badge tone="info" label="Inspección" />}
        action={<Button size="xs">Volver</Button>}
      />,
    );
    expect(customHtml).toContain('<h2 class="bw-forbidden-state__title">');
    expect(customHtml).toContain("RBAC 403");
    expect(customHtml).toContain("Inspección");
    expect(customHtml).toContain("Contacta con administración.");
    expect(customHtml).toContain("Volver");
  });
});
