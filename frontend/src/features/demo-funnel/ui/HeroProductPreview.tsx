"use client";

import { useState } from "react";
import { Badge, Card } from "@shared/ui/atoms";

export const HERO_DASHBOARD_IMAGE_PATH = "/images/hero-dashboard.png";

interface DispatchSampleRow {
  readonly lineCode: string;
  readonly routeName: string;
  readonly schedule: string;
  readonly vehicleAndDriver: string;
  readonly statusLabel: string;
  readonly statusTone: "success" | "danger" | "info";
}

const SAMPLE_ROWS: readonly DispatchSampleRow[] = [
  {
    lineCode: "L-04",
    routeName: "Estación Norte → Polígono Industrial",
    schedule: "06:30 – 14:15",
    vehicleAndDriver: "Bus 412-KLM · J. Navarro",
    statusLabel: "En ruta",
    statusTone: "success",
  },
  {
    lineCode: "L-12",
    routeName: "Lanzadera Campus Universitario",
    schedule: "07:15 – 15:00",
    vehicleAndDriver: "Bus 889-PRT · Alerta taller",
    statusLabel: "Conflicto",
    statusTone: "danger",
  },
  {
    lineCode: "L-09",
    routeName: "Circular Centro · Cocheras Sur",
    schedule: "08:00 – 16:00",
    vehicleAndDriver: "Bus 205-MNR · Reserva lista",
    statusLabel: "Disponible",
    statusTone: "info",
  },
];

export function HeroProductPreview() {
  const [imageMissing, setImageMissing] = useState<boolean>(false);

  return (
    <div className="bw-hero-showcase">
      <Card variant="elevated" padding="none" className="bw-hero-frame">
        <div className="bw-hero-frame__chrome">
          <div className="bw-hero-frame__dots" aria-hidden="true">
            <span className="bw-hero-frame__dot" />
            <span className="bw-hero-frame__dot" />
            <span className="bw-hero-frame__dot" />
          </div>
          <span className="bw-hero-frame__url">
            app.buswagen.es/dispatch · Torre de Control
          </span>
          <Badge tone="success" label="En vivo" />
        </div>

        {!imageMissing ? (
          <div className="bw-hero-frame__media">
            {/* Coloca tu captura en: frontend/public/images/hero-dashboard.png */}
            <img
              src={HERO_DASHBOARD_IMAGE_PATH}
              alt="Panel de Torre de Control de Buswagen mostrando líneas regulares, vehículos y turnos"
              className="bw-hero-frame__image"
              onError={() => setImageMissing(true)}
            />
          </div>
        ) : (
          <div className="bw-hero-frame__fallback">
            <div className="bw-hero-frame__fallback-head">
              <div>
                <p className="bw-hero-frame__fallback-kicker">
                  Jornada Operativa · Hoy
                </p>
                <p className="bw-hero-frame__fallback-title">
                  48 expediciones programadas · 3 cocheras
                </p>
              </div>
              <Badge tone="info" label="0 solapes" />
            </div>

            <div className="bw-hero-frame__fallback-list">
              {SAMPLE_ROWS.map((row) => (
                <div key={row.lineCode} className="bw-hero-frame__fallback-row">
                  <div>
                    <p className="bw-hero-frame__fallback-route">
                      <strong>{row.lineCode}</strong> · {row.routeName}
                    </p>
                    <p className="bw-hero-frame__fallback-meta">
                      {row.schedule} · {row.vehicleAndDriver}
                    </p>
                  </div>
                  <Badge tone={row.statusTone} label={row.statusLabel} />
                </div>
              ))}
            </div>

            <p className="bw-hero-frame__asset-hint">
              Imagen declarada lista: coloca tu archivo en{" "}
              <code>frontend/public/images/hero-dashboard.png</code>
            </p>
          </div>
        )}
      </Card>

      <div
        className="bw-hero-showcase__telemetry"
        aria-label="Indicadores clave"
      >
        <Card variant="default" padding="md" className="bw-hero-kpi">
          <span className="bw-hero-kpi__value">98,4%</span>
          <span className="bw-hero-kpi__label">Salidas puntuales en hora</span>
        </Card>
        <Card variant="default" padding="md" className="bw-hero-kpi">
          <span className="bw-hero-kpi__value">-75%</span>
          <span className="bw-hero-kpi__label">Tiempo en cuadrantes Excel</span>
        </Card>
      </div>
    </div>
  );
}
