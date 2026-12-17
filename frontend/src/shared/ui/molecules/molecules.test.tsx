import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import { Button, Checkbox, Input } from "../atoms";
import { AlertBanner } from "./AlertBanner";
import { EmptyState } from "./EmptyState";
import { FormField } from "./FormField";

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
