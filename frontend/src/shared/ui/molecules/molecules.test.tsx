import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import { Badge, Button, Checkbox, Input } from "../atoms";
import {
  AlertBanner,
  EmptyState,
  EntityCell,
  FilterPillGroup,
  FormField,
  KpiCard,
  NavigationItem,
  SearchField,
  Tab,
  TabList,
  TabPanel,
  Tabs,
} from "./index";

describe("shared/ui/molecules (A2.1: FormField, AlertBanner y EmptyState)", () => {
  it("FormField vincula label, input, errorMessage y helperText mediante aria-describedby y aria-invalid", () => {
    const html = renderToStaticMarkup(
      <FormField
        id="plate-number"
        label="Matrícula"
        required
        helperText="Formato europeo 0000-XXX"
        errorMessage="La matrícula es obligatoria."
      >
        {(controlProps) => <Input {...controlProps} defaultValue="" />}
      </FormField>,
    );

    expect(html).toContain(
      'class="bw-form-field bw-form-field--stack bw-form-field--full"',
    );
    expect(html).toContain('for="plate-number"');
    expect(html).toContain('id="plate-number"');
    expect(html).toContain("required");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain(
      'aria-describedby="plate-number-error plate-number-helper"',
    );
    expect(html).toContain('id="plate-number-error"');
    expect(html).toContain('role="alert"');
    expect(html).toContain("La matrícula es obligatoria.");
    expect(html).toContain('id="plate-number-helper"');
    expect(html).toContain("Formato europeo 0000-XXX");
  });

  it("FormField soporta layout inline para Checkbox sin aria-invalid cuando no hay error", () => {
    const html = renderToStaticMarkup(
      <FormField
        id="mark-workshop"
        label="Enviar vehículo a taller"
        layout="inline"
        fullWidth={false}
      >
        {(controlProps) => <Checkbox {...controlProps} defaultChecked />}
      </FormField>,
    );

    expect(html).toContain('class="bw-form-field bw-form-field--inline"');
    expect(html).toContain('class="bw-form-field__inline-row"');
    expect(html).toContain('id="mark-workshop"');
    expect(html).toContain('for="mark-workshop"');
    expect(html).not.toContain('aria-invalid="true"');
    expect(html).not.toContain('role="alert"');
  });

  it("AlertBanner aplica role='alert' en danger/warning, <output> nativo en success/info y role='note' en live='off'", () => {
    const dangerHtml = renderToStaticMarkup(
      <AlertBanner
        tone="danger"
        title="Conflicto de concurrencia"
        action={<Button size="xs">Recargar</Button>}
        onDismiss={() => undefined}
      >
        Otro operador modificó el servicio.
      </AlertBanner>,
    );
    expect(dangerHtml).toMatch(/^<div role="alert"/);
    expect(dangerHtml).toContain("bw-alert-banner--danger");
    expect(dangerHtml).toContain("Conflicto de concurrencia");
    expect(dangerHtml).toContain("Otro operador modificó el servicio.");
    expect(dangerHtml).toContain("Recargar");
    expect(dangerHtml).toContain(`aria-label="${t("common.close")}"`);
    expect(dangerHtml).toContain("bw-app-icon");

    const successHtml = renderToStaticMarkup(
      <AlertBanner tone="success">
        Asignación guardada correctamente.
      </AlertBanner>,
    );
    expect(successHtml).toMatch(/^<output\b/);
    expect(successHtml).toContain("bw-alert-banner--success");
    expect(successHtml).not.toContain('role="status"');

    const staticNoteHtml = renderToStaticMarkup(
      <AlertBanner tone="warning" live="off" icon={false}>
        Perfil en modo solo lectura.
      </AlertBanner>,
    );
    expect(staticNoteHtml).toMatch(/^<div role="note"/);
    expect(staticNoteHtml).not.toContain("bw-app-icon");
  });

  it("EmptyState renderiza icono, título, descripción, CTA y variante compacta", () => {
    const html = renderToStaticMarkup(
      <EmptyState
        icon="fleet"
        title="Sin vehículos disponibles"
        description="No hay unidades libres sin solape en este tramo horario."
        action={<Button size="xs">Actualizar</Button>}
        compact
      />,
    );

    expect(html).toContain('class="bw-empty-state bw-empty-state--compact"');
    expect(html).toContain("bw-empty-state__icon");
    expect(html).toContain("bw-app-icon");
    expect(html).toContain("Sin vehículos disponibles");
    expect(html).toContain(
      "No hay unidades libres sin solape en este tramo horario.",
    );
    expect(html).toContain("Actualizar");
  });
});

describe("shared/ui/molecules (A2.2a: KpiCard, EntityCell y FilterPillGroup)", () => {
  it("KpiCard renderiza etiqueta, valor con tono, icono, subtítulo y estado de carga accesible", () => {
    const loadedHtml = renderToStaticMarkup(
      <KpiCard
        label="Incidencias activas"
        value={3}
        subtitle="2 en pista · 1 en cochera"
        icon="alert"
        tone="danger"
      />,
    );
    expect(loadedHtml).toContain("bw-kpi-card");
    expect(loadedHtml).toContain("Incidencias activas");
    expect(loadedHtml).toContain(
      "bw-kpi-card__value bw-kpi-card__value--danger",
    );
    expect(loadedHtml).toContain("2 en pista · 1 en cochera");
    expect(loadedHtml).toContain("bw-app-icon");
    expect(loadedHtml).not.toContain('aria-busy="true"');

    const loadingHtml = renderToStaticMarkup(
      <KpiCard label="Disponibles" value={0} isLoading />,
    );
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain("bw-skeleton");
    expect(loadingHtml).not.toContain("bw-kpi-card__value");
  });

  it("EntityCell renderiza avatar + metadato atenuado y soporta leading custom con acción primaria", () => {
    const mutedHtml = renderToStaticMarkup(
      <EntityCell
        avatar="vehicle"
        primary="Sin vehículo asignado"
        secondary="L04-M1"
        muted
      />,
    );
    expect(mutedHtml).toContain("bw-entity-cell");
    expect(mutedHtml).toContain("bw-avatar--vehicle");
    expect(mutedHtml).toContain(
      'class="bw-entity-cell__primary bw-entity-cell__primary--muted"',
    );
    expect(mutedHtml).toContain("Sin vehículo asignado");
    expect(mutedHtml).toContain("L04-M1");

    const interactiveHtml = renderToStaticMarkup(
      <EntityCell
        leading={<Badge tone="info" label="L04" />}
        primary="Javier Navarro"
        secondary="COND-001"
        onPrimaryClick={() => undefined}
      />,
    );
    expect(interactiveHtml).toContain("bw-badge--info");
    expect(interactiveHtml).toContain("<button");
    expect(interactiveHtml).toContain("bw-entity-cell__primary-btn");
    expect(interactiveHtml).toContain("Javier Navarro");
    expect(interactiveHtml).toContain("COND-001");
  });

  it("FilterPillGroup usa <fieldset> y <legend> nativos, marca aria-pressed y muestra contadores", () => {
    const html = renderToStaticMarkup(
      <FilterPillGroup
        ariaLabel="Filtrar expediciones por estado"
        value="unassigned"
        onChange={() => undefined}
        options={[
          { value: "all", label: "Todas", count: 14 },
          { value: "unassigned", label: "Sin asignar", count: 2 },
          { value: "incident", label: "Incidencias", disabled: true },
        ]}
      />,
    );

    expect(html).toMatch(/^<fieldset\b/);
    expect(html).not.toContain('role="group"');
    expect(html).toContain(
      '<legend class="bw-sr-only">Filtrar expediciones por estado</legend>',
    );
    expect(html).toContain("bw-filter-pills__icon");
    expect(html).toContain("bw-button--primary");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("(14)");
    expect(html).toContain("(2)");
    expect(html).toContain("disabled");
  });
});

describe("shared/ui/molecules (A2.2b: NavigationItem)", () => {
  it("renderiza enlace <a> sin <li> raíz, con aria-current='page' cuando está activo y chevron opcional", () => {
    const html = renderToStaticMarkup(
      <NavigationItem
        label="Torre de Control"
        icon="home"
        href="/dispatch"
        active
        hasChevron
      />,
    );

    expect(html).toMatch(/^<a\b/);
    expect(html).not.toContain("<li");
    expect(html).toContain('href="/dispatch"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("bw-nav-item bw-nav-item--active");
    expect(html).toContain("bw-nav-item__chevron");
    expect(html).toContain("Torre de Control");
  });

  it("renderiza <button> autocontenido con aria-pressed y sin inyectar clases bw-button", () => {
    const html = renderToStaticMarkup(
      <NavigationItem
        label="Cambiar tema"
        icon="theme"
        pressed
        onClick={() => undefined}
      />,
    );

    expect(html).toMatch(/^<button\b/);
    expect(html).not.toContain("<li");
    expect(html).not.toContain("bw-button");
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("bw-nav-item bw-nav-item--action");
  });

  it("renderiza <span> con aria-disabled cuando está deshabilitado o no recibe acción", () => {
    const staticHtml = renderToStaticMarkup(
      <NavigationItem label="Próximamente" icon="settings" />,
    );
    expect(staticHtml).toMatch(/^<span\b/);
    expect(staticHtml).not.toContain("<li");
    expect(staticHtml).toContain('aria-disabled="true"');
    expect(staticHtml).toContain("bw-nav-item--disabled");

    const disabledLinkHtml = renderToStaticMarkup(
      <NavigationItem
        label="Cierre económico"
        icon="services"
        href="/finance"
        disabled
      />,
    );
    expect(disabledLinkHtml).toMatch(/^<span\b/);
    expect(disabledLinkHtml).not.toContain("<a");
    expect(disabledLinkHtml).toContain('aria-disabled="true"');
  });
});

describe("shared/ui/molecules (A2.3: Tabs WAI-ARIA APG y SearchField puro)", () => {
  it("Tabs vincula role='tablist', role='tab', aria-selected, aria-controls, role='tabpanel' y aria-labelledby", () => {
    const html = renderToStaticMarkup(
      <Tabs defaultValue="operativa" variant="pill">
        <TabList ariaLabel="Secciones del conductor">
          <Tab value="operativa">Operativa</Tab>
          <Tab value="rrhh">RRHH</Tab>
          <Tab value="calendario" disabled>
            Calendario
          </Tab>
        </TabList>
        <TabPanel value="operativa">Servicios activos</TabPanel>
        <TabPanel value="rrhh">Ficha laboral</TabPanel>
        <TabPanel value="calendario" keepMounted>
          Planificación semanal
        </TabPanel>
      </Tabs>,
    );

    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-label="Secciones del conductor"');
    expect(html).toContain('aria-orientation="horizontal"');
    expect(html).toContain("bw-tabs__list--pill");
    expect(html).toContain("bw-tabs__tab--pill bw-tabs__tab--active");
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-selected="false"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain("Servicios activos");
    expect(html).not.toContain("Ficha laboral");
    expect(html).toContain("Planificación semanal");

    const tabIdMatch = html.match(/id="([^"]+-tab-operativa)"/);
    const panelIdMatch = html.match(/id="([^"]+-panel-operativa)"/);
    expect(tabIdMatch).not.toBeNull();
    expect(panelIdMatch).not.toBeNull();
    if (tabIdMatch?.[1] && panelIdMatch?.[1]) {
      expect(html).toContain(`aria-controls="${panelIdMatch[1]}"`);
      expect(html).toContain(`aria-labelledby="${tabIdMatch[1]}"`);
    }
  });

  it("SearchField usa Input puro sin wrapper .bw-field, label sr-only y placeholder desde i18n", () => {
    const html = renderToStaticMarkup(
      <SearchField
        id="expeditions-search"
        label="Buscar expediciones"
        value=""
        onChange={() => undefined}
      />,
    );

    expect(html).not.toContain("bw-field");
    expect(html).toContain(
      '<label for="expeditions-search" class="bw-sr-only">Buscar expediciones</label>',
    );
    expect(html).toContain('id="expeditions-search"');
    expect(html).toContain('type="search"');
    expect(html).toContain(`placeholder="${t("common.searchPlaceholder")}"`);
    expect(html).toContain("bw-search-field__icon");
  });
});
