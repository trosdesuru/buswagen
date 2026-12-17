import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import {
  AppIcon,
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  Input,
  ProgressBar,
  Select,
  Skeleton,
  Textarea,
} from "./index";

describe("shared/ui/atoms (semántica accesible y pureza)", () => {
  it("Badge renderiza <span> estático (sin <output> ni rol status) con tono y metadato", () => {
    const html = renderToStaticMarkup(
      <Badge tone="success" label="Operativo" meta="12" className="extra" />,
    );

    expect(html).toContain("<span");
    expect(html).not.toContain("<output");
    expect(html).toContain('class="bw-badge bw-badge--success extra"');
    expect(html).toContain("Operativo");
    expect(html).toContain("· 12");
  });

  it("Skeleton renderiza <span aria-hidden='true'> decorativo sin <progress> ni texto en español", () => {
    const html = renderToStaticMarkup(
      <Skeleton width="6rem" height="2rem" shape="pill" className="custom" />,
    );

    expect(html).toContain("<span");
    expect(html).not.toContain("<progress");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="bw-skeleton bw-skeleton--pill custom"');
    expect(html).not.toContain("Cargando contenido");
  });

  it("Card compone clases con cn() y soporta elemento polimórfico", () => {
    const html = renderToStaticMarkup(
      <Card as="section" variant="subtle" padding="lg" className="panel-x">
        Contenido
      </Card>,
    );

    expect(html).toMatch(/^<section\b/);
    expect(html).toContain(
      'class="bw-card bw-card--subtle bw-card--pad-lg panel-x"',
    );
    expect(html).toContain("Contenido");
  });

  it("Button usa i18n para dots-vertical, respeta aria-label explícito y usa AppIcon", () => {
    const defaultDotsHtml = renderToStaticMarkup(
      <Button variant="dots-vertical" size="sm" />,
    );
    expect(defaultDotsHtml).toContain(
      `aria-label="${t("common.moreOptions")}"`,
    );
    expect(defaultDotsHtml).toContain("bw-app-icon");
    expect(defaultDotsHtml).toContain("<svg");

    const customDotsHtml = renderToStaticMarkup(
      <Button variant="dots-vertical" aria-label="Ver detalles de Elena" />,
    );
    expect(customDotsHtml).toContain('aria-label="Ver detalles de Elena"');

    const loadingHtml = renderToStaticMarkup(
      <Button isLoading>Guardando</Button>,
    );
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).toContain("disabled");
    expect(loadingHtml).toContain("bw-button__spinner");

    const dropdownHtml = renderToStaticMarkup(
      <Button variant="borderless" icon>
        Ordenar
      </Button>,
    );
    expect(dropdownHtml).toContain("Ordenar");
    expect(dropdownHtml).toContain("bw-app-icon");
  });

  it("Avatar renderiza dimensiones explícitas (32px / 42px) con aria-hidden para evitar CLS", () => {
    const smHtml = renderToStaticMarkup(<Avatar kind="employee" size="sm" />);
    expect(smHtml).toContain('aria-hidden="true"');
    expect(smHtml).toContain(
      'class="bw-avatar bw-avatar--employee bw-avatar--sm"',
    );
    expect(smHtml).toContain('width="32"');
    expect(smHtml).toContain('height="32"');

    const lgHtml = renderToStaticMarkup(
      <Avatar kind="vehicle" size="lg" className="fleet-avatar" />,
    );
    expect(lgHtml).toContain(
      'class="bw-avatar bw-avatar--vehicle bw-avatar--lg fleet-avatar"',
    );
    expect(lgHtml).toContain('width="42"');
    expect(lgHtml).toContain('height="42"');
  });

  it("Input renderiza control puro por defecto y mantiene wrapper transitorio solo cuando recibe label", () => {
    const pureHtml = renderToStaticMarkup(
      <Input
        id="plate-input"
        controlSize="sm"
        fullWidth={false}
        aria-invalid={true}
        aria-describedby="plate-error"
        defaultValue="4120-KLM"
      />,
    );
    expect(pureHtml).toMatch(/^<input\b/);
    expect(pureHtml).not.toContain("bw-field");
    expect(pureHtml).not.toContain("<label");
    expect(pureHtml).toContain('class="bw-input bw-input--sm bw-input--auto"');
    expect(pureHtml).toContain('aria-invalid="true"');
    expect(pureHtml).toContain('aria-describedby="plate-error"');

    const legacyHtml = renderToStaticMarkup(
      <Input
        id="fleet-code"
        label="Código de flota"
        required
        errorMessage="Campo obligatorio"
        defaultValue=""
      />,
    );
    expect(legacyHtml).toContain('class="bw-field bw-field--full"');
    expect(legacyHtml).toContain('for="fleet-code"');
    expect(legacyHtml).toContain('aria-describedby="fleet-code-feedback"');
    expect(legacyHtml).toContain('role="alert"');
    expect(legacyHtml).toContain("Campo obligatorio");
  });

  it("Select renderiza control puro con AppIcon y soporta modo transitorio con label", () => {
    const options = [
      { value: "active", label: "Operativo" },
      { value: "maintenance", label: "En taller", disabled: true },
    ] as const;

    const pureHtml = renderToStaticMarkup(
      <Select
        id="vehicle-status"
        controlSize="sm"
        fullWidth={false}
        placeholder="Selecciona estado"
        options={options}
        aria-invalid={true}
      />,
    );
    expect(pureHtml).toMatch(
      /^<div class="bw-select-wrapper bw-select-wrapper--auto">/,
    );
    expect(pureHtml).not.toContain("bw-field");
    expect(pureHtml).not.toContain("<label");
    expect(pureHtml).toContain("bw-select__chevron");
    expect(pureHtml).toContain("bw-app-icon");
    expect(pureHtml).toContain("Selecciona estado");
    expect(pureHtml).toContain("En taller");

    const legacyHtml = renderToStaticMarkup(
      <Select
        id="role-select"
        label="Perfil"
        options={options}
        errorMessage="Selecciona una opción"
        defaultValue="active"
      />,
    );
    expect(legacyHtml).toContain('class="bw-field bw-field--full"');
    expect(legacyHtml).toContain('for="role-select"');
    expect(legacyHtml).toContain('role="alert"');
  });

  it("Textarea renderiza <textarea> puro con controlSize, resize y atributos ARIA", () => {
    const html = renderToStaticMarkup(
      <Textarea
        id="incident-notes"
        controlSize="sm"
        resize="none"
        fullWidth={false}
        rows={4}
        aria-invalid={true}
        aria-describedby="notes-hint"
        defaultValue="Relevo completado"
      />,
    );

    expect(html).toMatch(/^<textarea\b/);
    expect(html).not.toContain("bw-field");
    expect(html).toContain(
      'class="bw-textarea bw-textarea--sm bw-textarea--resize-none bw-textarea--auto"',
    );
    expect(html).toContain('rows="4"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="notes-hint"');
  });

  it("Checkbox renderiza <input type='checkbox'> puro con tamaño y atributos ARIA", () => {
    const html = renderToStaticMarkup(
      <Checkbox
        id="mark-maintenance"
        controlSize="sm"
        defaultChecked
        aria-invalid={true}
        aria-describedby="checkbox-help"
      />,
    );

    expect(html).toMatch(/^<input\b/);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('class="bw-checkbox bw-checkbox--sm"');
    expect(html).toContain("checked");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="checkbox-help"');
  });

  it("ProgressBar usa <progress> nativo con aria-label obligatorio y normaliza valores fuera de rango", () => {
    const normalHtml = renderToStaticMarkup(
      <ProgressBar
        value={40}
        min={20}
        max={60}
        tone="success"
        size="sm"
        aria-label="Horas mensuales del conductor"
        aria-valuetext="40 de 60 horas"
      />,
    );
    expect(normalHtml).toMatch(/^<progress\b/);
    expect(normalHtml).not.toContain('role="progressbar"');
    expect(normalHtml).toContain('aria-label="Horas mensuales del conductor"');
    expect(normalHtml).toContain('aria-valuetext="40 de 60 horas"');
    expect(normalHtml).toContain('value="20"');
    expect(normalHtml).toContain('max="40"');
    expect(normalHtml).toContain("bw-progress--sm");
    expect(normalHtml).toContain("bw-progress--success");

    const overflowHtml = renderToStaticMarkup(
      <ProgressBar value={145} aria-label="Exceso de carga" />,
    );
    expect(overflowHtml).toContain('value="100"');
    expect(overflowHtml).toContain('max="100"');

    const underflowHtml = renderToStaticMarkup(
      <ProgressBar value={-15} aria-label="Sin carga" />,
    );
    expect(underflowHtml).toContain('value="0"');
    expect(underflowHtml).toContain('max="100"');

    const nanHtml = renderToStaticMarkup(
      <ProgressBar value={Number.NaN} aria-label="Carga indefinida" />,
    );
    expect(nanHtml).toContain('value="0"');
    expect(nanHtml).toContain('max="100"');
  });

  it("ButtonLink renderiza un enlace <a> con variantes .bw-button compartidas", () => {
    const html = renderToStaticMarkup(
      <ButtonLink
        href="/incidents?expeditionId=exp-1"
        variant="danger"
        size="xs"
        fullWidth
      >
        <AppIcon name="alert" size={13} />
        <span>Relevar</span>
      </ButtonLink>,
    );

    expect(html).toMatch(/^<a\b/);
    expect(html).toContain('href="/incidents?expeditionId=exp-1"');
    expect(html).toContain(
      'class="bw-button bw-button--danger bw-button--xs bw-button--full"',
    );
    expect(html).toContain("bw-app-icon");
    expect(html).toContain("Relevar");
  });
});
