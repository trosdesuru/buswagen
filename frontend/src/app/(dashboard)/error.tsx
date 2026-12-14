"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AppIcon, Badge, Button, Card } from "@shared/ui/atoms";

export interface DashboardErrorProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

export default function DashboardError({
  error,
  reset,
}: Readonly<DashboardErrorProps>) {
  useEffect(() => {
    console.error("[Buswagen DashboardError]", error);
  }, [error]);

  return (
    <Card
      as="section"
      variant="default"
      padding="lg"
      className="bw-dispatch-board__state-card"
      role="alert"
    >
      <div>
        <Badge tone="danger" label="Contención de fallo · Error Boundary" />
      </div>

      <h1 className="bw-dispatch-board__state-title">
        Se ha producido un error inesperado en esta vista
      </h1>

      <p className="bw-dispatch-board__state-desc">
        {error.message ||
          "El módulo ha quedado aislado para proteger el resto de la sesión operativa."}
      </p>

      <div>
        <Button variant="primary" size="sm" onClick={reset}>
          <AppIcon name="refresh" size={14} />
          <span>Reintentar carga</span>
        </Button>{" "}
        <Link
          href="/dispatch"
          className="bw-button bw-button--secondary bw-button--sm"
        >
          Volver a Torre de Control
        </Link>
      </div>
    </Card>
  );
}
