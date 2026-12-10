"use client";

import { useState } from "react";
import { Badge, Card } from "@shared/ui/atoms";

type CapabilityCategory = "all" | "dispatch" | "incidents" | "hr" | "finance";

interface CategoryTab {
  readonly id: CapabilityCategory;
  readonly label: string;
}

interface OperationalCapability {
  readonly id: string;
  readonly category: Exclude<CapabilityCategory, "all">;
  readonly categoryLabel: string;
  readonly roleOwner: string;
  readonly title: string;
  readonly description: string;
  readonly impactMetric: string;
}

const CATEGORY_TABS: readonly CategoryTab[] = [
  { id: "all", label: "Toda la operativa" },
  { id: "dispatch", label: "Planificación y Tráfico" },
  { id: "incidents", label: "Incidencias en Pista" },
  { id: "hr", label: "RRHH y Nóminas" },
  { id: "finance", label: "Control Económico" },
];

const CAPABILITIES: readonly OperationalCapability[] = [
  {
    id: "regular-lines-engine",
    category: "dispatch",
    categoryLabel: "Planificación y Tráfico",
    roleOwner: "Jefatura de Tráfico",
    title: "Generación automática de expediciones regulares",
    description:
      "Convierte tus plantillas semanales de línea en servicios diarios asignados por cochera, evitando fórmulas rotas y versiones duplicadas de Excel.",
    impactMetric: "Cuadrante diario en minutos",
  },
  {
    id: "conflict-radar",
    category: "dispatch",
    categoryLabel: "Planificación y Tráfico",
    roleOwner: "Jefatura de Tráfico",
    title: "Detector de solapes, descansos y taller",
    description:
      "Bloquea antes de salir a pista cualquier doble asignación de vehículo, autobús inmovilizado en mantenimiento o incumplimiento de descanso entre jornadas.",
    impactMetric: "0 descubiertos por error humano",
  },
  {
    id: "hot-reassignment",
    category: "incidents",
    categoryLabel: "Incidencias en Pista",
    roleOwner: "Inspección",
    title: "Reasignación en caliente desde pista o SAE",
    description:
      "Ante una avería o baja imprevista, localiza al instante conductores de reserva disponibles y releva el servicio con trazabilidad completa.",
    impactMetric: "Resolución en menos de 60 s",
  },
  {
    id: "driver-mobile-sheet",
    category: "incidents",
    categoryLabel: "Incidencias en Pista",
    roleOwner: "Conducción",
    title: "Hoja de ruta digital y listado de viajeros en móvil",
    description:
      "Sustituye los partes en papel: cada conductor consulta sus horarios, paradas, vehículo asignado y pasajeros autorizados desde su teléfono.",
    impactMetric: "100% sin papel en cabina",
  },
  {
    id: "hr-payroll-bridge",
    category: "hr",
    categoryLabel: "RRHH y Nóminas",
    roleOwner: "Sub-inspección y RRHH",
    title: "Consolidación de horas reales, nocturnidad y dietas",
    description:
      "Valida los excesos de jornada y suplementos sobre el servicio realmente ejecutado y exporta el cierre limpio directo a nóminas.",
    impactMetric: "Sin transcripción manual",
  },
  {
    id: "route-profitability",
    category: "finance",
    categoryLabel: "Control Económico",
    roleOwner: "Administración y Dirección",
    title: "Auditoría de kilómetros y rentabilidad por línea",
    description:
      "Compara kilómetros teóricos frente a realizados, controla horas extra por contrato y obtén visibilidad real del margen operativo de cada concesión.",
    impactMetric: "Control multi-empresa unificado",
  },
];

export function SolutionExplorer() {
  const [activeCategory, setActiveCategory] =
    useState<CapabilityCategory>("all");

  const visibleCapabilities =
    activeCategory === "all"
      ? CAPABILITIES
      : CAPABILITIES.filter((item) => item.category === activeCategory);

  return (
    <div className="bw-explorer">
      <div
        className="bw-explorer__tabs"
        role="tablist"
        aria-label="Filtrar soluciones operativas"
      >
        {CATEGORY_TABS.map((tab) => {
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={
                isActive
                  ? "bw-explorer__tab bw-explorer__tab--active"
                  : "bw-explorer__tab"
              }
              onClick={() => setActiveCategory(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="bw-explorer__grid">
        {visibleCapabilities.map((item) => (
          <Card
            key={item.id}
            variant="default"
            padding="lg"
            as="article"
            className="bw-capability-card"
          >
            <div className="bw-capability-card__meta">
              <Badge tone="info" label={item.categoryLabel} />
              <span className="bw-capability-card__role">{item.roleOwner}</span>
            </div>

            <h3 className="bw-capability-card__title">{item.title}</h3>
            <p className="bw-capability-card__desc">{item.description}</p>

            <div className="bw-capability-card__footer">
              <Badge tone="success" label={item.impactMetric} />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
