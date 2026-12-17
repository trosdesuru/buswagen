import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@shared/i18n";
import { AppIcon, Avatar, Button } from "../atoms";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Modal,
  SideDrawer,
} from "./index";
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
