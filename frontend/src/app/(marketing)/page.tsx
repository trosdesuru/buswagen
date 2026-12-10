import { DemoAccessForm } from "@features/demo-funnel/ui/DemoAccessForm";
import { HeroProductPreview } from "@features/demo-funnel/ui/HeroProductPreview";
import { SolutionExplorer } from "@features/demo-funnel/ui/SolutionExplorer";
import { Badge, Card } from "@shared/ui/atoms";
import "./landing.css";

interface RoleWorkflowSummary {
  readonly role: string;
  readonly summary: string;
}

interface ImpactBenchmark {
  readonly value: string;
  readonly label: string;
}

interface ServiceModality {
  readonly title: string;
  readonly description: string;
  readonly statusLabel: string;
  readonly statusTone: "success" | "info";
}

const ROLE_WORKFLOWS: readonly RoleWorkflowSummary[] = [
  {
    role: "Jefatura de Tráfico",
    summary:
      "Planifica líneas regulares, asigna flota y conductores y detecta conflictos antes del arranque.",
  },
  {
    role: "Inspección y Sub-inspección",
    summary:
      "Resuelve incidencias en caliente en pista y valida excesos horarios, nocturnidad y dietas para nóminas.",
  },
  {
    role: "Conducción, RRHH y Administración",
    summary:
      "Hoja de ruta móvil sin papel para el conductor y cierre económico auditable por cada línea.",
  },
];

const IMPACT_BENCHMARKS: readonly ImpactBenchmark[] = [
  {
    value: "-75%",
    label: "Tiempo dedicado a cuadrantes diarios y cambios manuales",
  },
  {
    value: "0",
    label: "Salidas con vehículos en taller o solapes de descanso legal",
  },
  {
    value: "6 roles",
    label: "Operando sobre el mismo dato en tiempo real sin llamadas extra",
  },
  {
    value: "100%",
    label: "Trazabilidad entre servicio planificado, ejecutado y facturado",
  },
];

const SERVICE_MODALITIES: readonly ServiceModality[] = [
  {
    title: "Líneas Regulares",
    description:
      "Plantillas semanales, expediciones diarias, relevos y control de puntualidad por cabecera.",
    statusLabel: "Disponible en MVP",
    statusTone: "success",
  },
  {
    title: "Lanzaderas Corporativas",
    description:
      "Servicios continuos a parques empresariales, centros logísticos y hubs tecnológicos.",
    statusLabel: "Compatible",
    statusTone: "success",
  },
  {
    title: "Turnos de Fábrica",
    description:
      "Planificación sincronizada con relevos rotativos de planta y control de ocupación por turno.",
    statusLabel: "Compatible",
    statusTone: "success",
  },
  {
    title: "Transporte Escolar",
    description:
      "Gestión de rutas recurrentes, acompañantes y listados de pasajeros por parada.",
    statusLabel: "Compatible",
    statusTone: "success",
  },
  {
    title: "Discrecionales",
    description:
      "Presupuestos, servicios puntuales y conectores ERP externos para flotas mixtas.",
    statusLabel: "Fase 6 · Roadmap",
    statusTone: "info",
  },
];

export default function MarketingLandingPage() {
  return (
    <div className="bw-landing">
      <header className="bw-landing__topbar">
        <div className="bw-landing__container bw-landing__topbar-inner">
          <a href="#inicio" className="bw-landing__brand">
            <span className="bw-landing__brand-mark">BW</span>
            <span>Buswagen</span>
          </a>

          <nav className="bw-landing__nav" aria-label="Navegación principal">
            <a href="#soluciones" className="bw-landing__nav-item">
              Soluciones
            </a>
            <a href="#acceso-demo" className="bw-landing__nav-item">
              Perfiles operativos
            </a>
            <a href="#impacto" className="bw-landing__nav-item">
              Impacto
            </a>
            <a href="#modalidades" className="bw-landing__nav-item">
              Modalidades
            </a>
          </nav>

          <a href="#acceso-demo" className="bw-landing__cta-pill">
            Probar Sandbox Demo →
          </a>
        </div>
      </header>

      <main id="inicio">
        {/* 1. HERO ASIMÉTRICO */}
        <section className="bw-landing__hero">
          <div className="bw-landing__container bw-landing__hero-grid">
            <div className="bw-landing__hero-copy">
              <div>
                <Badge
                  tone="info"
                  label="Plataforma Operativa para Operadores de Autobús"
                />
              </div>

              <h1 className="bw-landing__hero-headline">
                Tu aliado tecnológico para dirigir{" "}
                <span className="bw-landing__hero-accent">
                  flota, tráfico y conductores
                </span>{" "}
                sin Excel ni papel.
              </h1>

              <p className="bw-landing__hero-lead">
                Centraliza la planificación de líneas regulares, detecta
                conflictos antes de salir de cochera, resuelve incidencias en
                pista y cierra el cuadrante de RRHH en una única plataforma
                multi-empresa.
              </p>

              <div className="bw-landing__hero-actions">
                <a
                  href="#acceso-demo"
                  className="bw-landing__cta-pill bw-landing__cta-pill--lg"
                >
                  Explorar Sandbox Interactivo →
                </a>
                <a href="#soluciones" className="bw-landing__cta-secondary">
                  Ver cómo funciona
                </a>
              </div>

              <div className="bw-landing__hero-trust">
                <span className="bw-landing__hero-trust-item">
                  <span
                    className="bw-landing__hero-trust-dot"
                    aria-hidden="true"
                  />
                  Acceso inmediato sin tarjeta
                </span>
                <span className="bw-landing__hero-trust-item">
                  <span
                    className="bw-landing__hero-trust-dot"
                    aria-hidden="true"
                  />
                  Importación directa desde CSV / Excel
                </span>
                <span className="bw-landing__hero-trust-item">
                  <span
                    className="bw-landing__hero-trust-dot"
                    aria-hidden="true"
                  />
                  Cambio instantáneo entre 6 roles
                </span>
              </div>
            </div>

            <HeroProductPreview />
          </div>
        </section>

        {/* 2. DECLARACIÓN EDITORIAL */}
        <section className="bw-landing__statement">
          <div className="bw-landing__container bw-landing__statement-inner">
            <Badge tone="neutral" label="CONOCE BUSWAGEN" />
            <h2 className="bw-landing__statement-title">
              No dejes que las hojas de cálculo rotas frenen la puntualidad y
              rentabilidad de tu flota.
            </h2>
            <p className="bw-landing__statement-subtitle">
              Diseñado desde la operativa real de cocheras para conectar a
              Tráfico, Inspección, RRHH y Conducción sobre una sola fuente de
              verdad.
            </p>
          </div>
        </section>

        {/* 3. EXPLORADOR INTERACTIVO DE SOLUCIONES */}
        <section id="soluciones" className="bw-landing__section">
          <div className="bw-landing__container">
            <div className="bw-landing__section-head">
              <h2 className="bw-landing__section-title">
                ¿Cómo te ayudamos en cada turno?
              </h2>
              <p className="bw-landing__section-subtitle">
                Filtra por área operativa y descubre cómo Buswagen elimina
                cuellos de botella desde la planificación hasta la nómina.
              </p>
            </div>

            <SolutionExplorer />
          </div>
        </section>

        {/* 4. EMBUDO DE CONVERSIÓN + SANDBOX DEMO (OPCIÓN B) */}
        <section
          id="acceso-demo"
          className="bw-landing__section bw-landing__section--tinted"
        >
          <div className="bw-landing__container bw-landing__funnel-grid">
            <div className="bw-landing__roles-pitch">
              <div>
                <Badge tone="info" label="SANDBOX AUTO-EXPLORABLE" />
              </div>
              <h2 className="bw-landing__section-title">
                Cada empresa tiene su propia operativa. Pruébala en vivo.
              </h2>
              <p className="bw-landing__section-subtitle">
                Accede a un entorno precargado con líneas regulares, vehículos y
                conductores reales. Cambia de perfil con un clic para comprobar
                qué ve cada departamento.
              </p>

              <div className="bw-landing__roles-list">
                {ROLE_WORKFLOWS.map((item) => (
                  <div key={item.role} className="bw-landing__role-item">
                    <span className="bw-landing__role-name">{item.role}</span>
                    <span className="bw-landing__role-desc">
                      {item.summary}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <DemoAccessForm />
          </div>
        </section>

        {/* 5. BANDA DE IMPACTO OPERATIVO */}
        <section id="impacto" className="bw-landing__impact">
          <div className="bw-landing__container">
            <div className="bw-landing__impact-head">
              <h2 className="bw-landing__impact-title">
                Control operativo medible desde el primer día.
              </h2>
              <p className="bw-landing__impact-subtitle">
                Sustituye la gestión reactiva por teléfono y papel por procesos
                auditables y sin fricción.
              </p>
            </div>

            <div className="bw-landing__impact-grid">
              {IMPACT_BENCHMARKS.map((metric) => (
                <div key={metric.label} className="bw-landing__impact-stat">
                  <span className="bw-landing__impact-value">
                    {metric.value}
                  </span>
                  <span className="bw-landing__impact-label">
                    {metric.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. MODALIDADES DE SERVICIO */}
        <section id="modalidades" className="bw-landing__section">
          <div className="bw-landing__container">
            <div className="bw-landing__section-head">
              <h2 className="bw-landing__section-title">
                Una plataforma. Todas tus operativas de viajeros.
              </h2>
              <p className="bw-landing__section-subtitle">
                Empieza hoy con tus líneas regulares y escala progresivamente al
                resto de servicios de tu flota.
              </p>
            </div>

            <div className="bw-landing__modalities-grid">
              {SERVICE_MODALITIES.map((modality) => (
                <Card
                  key={modality.title}
                  variant="subtle"
                  padding="md"
                  as="article"
                  className="bw-modality-card"
                >
                  <div>
                    <h3 className="bw-modality-card__title">
                      {modality.title}
                    </h3>
                    <p className="bw-modality-card__desc">
                      {modality.description}
                    </p>
                  </div>
                  <div>
                    <Badge
                      tone={modality.statusTone}
                      label={modality.statusLabel}
                    />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bw-landing__footer">
        <div className="bw-landing__container">
          <div className="bw-landing__footer-grid">
            <div>
              <p className="bw-landing__footer-title">Buswagen</p>
              <p className="bw-landing__footer-text">
                Software SaaS multi-empresa para la planificación de líneas
                regulares, Torre de Control de flota y gestión integral de
                conductores.
              </p>
            </div>

            <div>
              <p className="bw-landing__footer-title">Plataforma</p>
              <ul className="bw-landing__footer-list">
                <li>Torre de Control diaria</li>
                <li>Gestión de incidencias en pista</li>
                <li>Cuadre horario y dietas RRHH</li>
                <li>Portal móvil del conductor</li>
              </ul>
            </div>

            <div>
              <p className="bw-landing__footer-title">Acceso Demo</p>
              <ul className="bw-landing__footer-list">
                <li>Sandbox multi-rol interactivo</li>
                <li>Importador de flota y conductores CSV</li>
                <li>Generación de hojas de ruta PDF</li>
              </ul>
            </div>
          </div>

          <div className="bw-landing__footer-bottom">
            <span>
              © {new Date().getFullYear()} Buswagen · Todos los derechos
              reservados.
            </span>
            <span>Arquitectura Multi-Tenant · Transporte de Viajeros</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
