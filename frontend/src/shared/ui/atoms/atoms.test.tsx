import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import { Avatar } from "./Avatar";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { Skeleton } from "./Skeleton";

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
});
