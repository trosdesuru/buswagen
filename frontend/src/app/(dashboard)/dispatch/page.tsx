"use client";

import { useDemoSession } from "@features/demo-shell/model/DemoSessionContext";
import { ROLE_DEFINITIONS } from "@features/demo-shell/model/roleConfig";
import { Badge, Button, Card } from "@shared/ui/atoms";

export default function DispatchSandboxPage() {
  const { session, activeRole, roleDefinition, setActiveRole } =
    useDemoSession();

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--gap-section)",
      }}
    >
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "var(--gap-stack-md)",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--gap-stack-xs)",
            maxWidth: "46rem",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "var(--gap-inline-sm)",
            }}
          >
            <Badge
              tone={roleDefinition.badgeTone}
              label={`Perspectiva: ${roleDefinition.label}`}
            />
            <Badge tone="neutral" label={session.demoOrgSlug} />
          </div>

          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "var(--type-heading-lg-size)",
              lineHeight: "var(--type-heading-lg-leading)",
              fontWeight: "var(--weight-bold)",
              color: "var(--text-primary)",
            }}
          >
            Torre de Control · Líneas Regulares
          </h1>

          <p
            style={{
              fontSize: "var(--type-body-sm-size)",
              lineHeight: "var(--type-body-sm-leading)",
              color: "var(--text-secondary)",
            }}
          >
            {roleDefinition.summary}
          </p>
        </div>
      </header>

      <section
        aria-label="Resumen operativo de jornada"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(15rem, 1fr))",
          gap: "var(--gap-stack-md)",
        }}
      >
        <Card variant="default" padding="md">
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--gap-stack-xs)",
            }}
          >
            <span
              style={{
                fontSize: "var(--type-label-xs-size)",
                lineHeight: "var(--type-label-xs-leading)",
                color: "var(--text-secondary)",
                fontWeight: "var(--weight-medium)",
              }}
            >
              Expediciones programadas hoy
            </span>
            <span
              className="tabular-nums"
              style={{
                fontFamily: "var(--font-numeric)",
                fontSize: "var(--type-heading-lg-size)",
                lineHeight: "var(--type-heading-lg-leading)",
                fontWeight: "var(--weight-bold)",
                color: "var(--text-primary)",
              }}
            >
              48 servicios
            </span>
            <div>
              <Badge tone="success" label="47 asignados" />
            </div>
          </div>
        </Card>

        <Card variant="default" padding="md">
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--gap-stack-xs)",
            }}
          >
            <span
              style={{
                fontSize: "var(--type-label-xs-size)",
                lineHeight: "var(--type-label-xs-leading)",
                color: "var(--text-secondary)",
                fontWeight: "var(--weight-medium)",
              }}
            >
              Disponibilidad de flota
            </span>
            <span
              className="tabular-nums"
              style={{
                fontFamily: "var(--font-numeric)",
                fontSize: "var(--type-heading-lg-size)",
                lineHeight: "var(--type-heading-lg-leading)",
                fontWeight: "var(--weight-bold)",
                color: "var(--text-accent)",
              }}
            >
              32 / 34 buses
            </span>
            <div>
              <Badge tone="info" label="2 reservas en cochera" />
            </div>
          </div>
        </Card>

        <Card variant="default" padding="md">
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "var(--gap-stack-xs)",
            }}
          >
            <span
              style={{
                fontSize: "var(--type-label-xs-size)",
                lineHeight: "var(--type-label-xs-leading)",
                color: "var(--text-secondary)",
                fontWeight: "var(--weight-medium)",
              }}
            >
              Radar de conflictos
            </span>
            <span
              className="tabular-nums"
              style={{
                fontFamily: "var(--font-numeric)",
                fontSize: "var(--type-heading-lg-size)",
                lineHeight: "var(--type-heading-lg-leading)",
                fontWeight: "var(--weight-bold)",
                color: "var(--text-danger-strong)",
              }}
            >
              1 alerta activa
            </span>
            <div>
              <Badge tone="danger" label="L-12 · Vehículo en taller" />
            </div>
          </div>
        </Card>
      </section>

      <Card variant="default" padding="lg" as="section">
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--gap-stack-md)",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "var(--gap-inline-sm)",
            }}
          >
            <h2
              style={{
                fontSize: "var(--type-heading-md-size)",
                lineHeight: "var(--type-heading-md-leading)",
                fontWeight: "var(--weight-bold)",
                color: "var(--text-primary)",
              }}
            >
              App Shell Multi-Rol operativo (Fase 1 completada)
            </h2>
            <Badge tone="info" label="Listo para Fase 2 · Multi-Tenant" />
          </div>

          <p
            style={{
              fontSize: "var(--type-body-sm-size)",
              lineHeight: "var(--type-body-sm-leading)",
              color: "var(--text-secondary)",
            }}
          >
            Prueba cambiar de rol desde la barra superior o mediante los accesos
            rápidos para comprobar cómo se adaptan los permisos del menú lateral
            y la vista operativa:
          </p>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--gap-inline-sm)",
            }}
          >
            {Object.values(ROLE_DEFINITIONS).map((role) => (
              <Button
                key={role.id}
                variant={activeRole === role.id ? "primary" : "secondary"}
                size="sm"
                onClick={() => setActiveRole(role.id)}
              >
                {role.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
