import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import { AppIcon, Button } from "../atoms";
import { Modal } from "./index";
import { isTopOverlay, pushOverlay } from "./overlay";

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
