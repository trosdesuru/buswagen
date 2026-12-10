"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, Button } from "@shared/ui/atoms";
import { useDemoSession } from "../model/DemoSessionContext";

export function BookCustomDemoBanner() {
  const { session } = useDemoSession();
  const [customDemoRequested, setCustomDemoRequested] =
    useState<boolean>(false);

  const hasVisitorIdentity = Boolean(
    session.visitorName || session.visitorCompany,
  );

  return (
    <section
      className="bw-demo-banner"
      aria-label="Barra de sesión Sandbox Demo"
    >
      <div className="bw-demo-banner__inner">
        <div className="bw-demo-banner__info">
          <Badge tone="info" label="SANDBOX DEMO" />
          <p className="bw-demo-banner__text">
            {hasVisitorIdentity ? (
              <>
                Sesión de <strong>{session.visitorName ?? "Invitado/a"}</strong>
                {session.visitorCompany
                  ? ` (${session.visitorCompany})`
                  : ""}{" "}
                ·{" "}
              </>
            ) : null}
            <span className="bw-demo-banner__muted">
              Entorno precargado: {session.demoOrgName}
            </span>
          </p>
        </div>

        <div className="bw-demo-banner__actions">
          {customDemoRequested ? (
            <output className="bw-demo-banner__confirmed">
              Solicitud registrada · Te contactaremos para configurarla
            </output>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCustomDemoRequested(true)}
            >
              Solicitar demo con mis líneas
            </Button>
          )}

          <Link href="/" className="bw-demo-banner__exit">
            Salir a inicio
          </Link>
        </div>
      </div>
    </section>
  );
}
