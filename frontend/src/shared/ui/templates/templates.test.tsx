import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import { Badge, Button } from "../atoms";
import { ErrorFallbackTemplate, OperationalBoardTemplate } from "./index";

describe("shared/ui/templates (A4.1: OperationalBoardTemplate y ErrorFallbackTemplate)", () => {
  it("ErrorFallbackTemplate usa textos i18n por defecto, role='alert', reintento y slot action sin filtrar mensajes técnicos", () => {
    const html = renderToStaticMarkup(
      <ErrorFallbackTemplate
        badgeLabel="Error Boundary"
        onReset={() => undefined}
        action={
          <Button variant="secondary" size="sm">
            Inicio
          </Button>
        }
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("bw-error-fallback");
    expect(html).toContain("Error Boundary");
    expect(html).toContain('<h1 class="bw-error-fallback__title">');
    expect(html).toContain(t("errors.unexpectedTitle"));
    expect(html).toContain(t("errors.unexpectedDescription"));
    expect(html).toContain(t("common.retry"));
    expect(html).toContain("Inicio");
  });

  it("OperationalBoardTemplate renderiza cabecera, banners, KPIs, toolbar, cuerpo y overlays", () => {
    const html = renderToStaticMarkup(
      <OperationalBoardTemplate
        title="Torre de Control"
        subtitle="Expediciones de hoy"
        headerActions={<Button size="sm">Actualizar</Button>}
        banners={[
          {
            id: "info-1",
            tone: "info",
            message: "Sincronización operativa activa.",
          },
        ]}
        kpis={[{ id: "open", label: "Abiertas", value: 2, tone: "danger" }]}
        kpisAriaLabel="Indicadores operativos"
        toolbar={<div>Filtros rápidos</div>}
        overlays={<div>Panel lateral</div>}
      >
        <div>Tabla de expediciones</div>
      </OperationalBoardTemplate>,
    );

    expect(html).toContain("bw-board-template");
    expect(html).toContain("Torre de Control");
    expect(html).toContain("Expediciones de hoy");
    expect(html).toContain("Sincronización operativa activa.");
    expect(html).toContain('aria-label="Indicadores operativos"');
    expect(html).toContain("Filtros rápidos");
    expect(html).toContain("Tabla de expediciones");
    expect(html).toContain("Panel lateral");
  });

  it("OperationalBoardTemplate delega en ForbiddenStateView cuando isForbidden=true sin escalado de rol", () => {
    const html = renderToStaticMarkup(
      <OperationalBoardTemplate
        title="Gestión de Flota"
        isForbidden
        forbiddenTitle="Sin acceso a Flota"
        forbiddenRoleBadge={<Badge tone="info" label="Conducción" />}
        forbiddenAction={<Button size="sm">Volver</Button>}
      >
        <div>Contenido oculto</div>
      </OperationalBoardTemplate>,
    );

    expect(html).toContain("bw-forbidden-state");
    expect(html).toContain("Sin acceso a Flota");
    expect(html).toContain("Conducción");
    expect(html).toContain("Volver");
    expect(html).not.toContain("Contenido oculto");
  });
});
