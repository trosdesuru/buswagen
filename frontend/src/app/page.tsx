"use client";

import { useEffect, useState } from "react";

interface HealthPayload {
  readonly status: string;
  readonly service: string;
  readonly environment: string;
  readonly demo_mode: boolean;
}

type ConnectionState =
  | { readonly kind: "loading" }
  | { readonly kind: "ok"; readonly data: HealthPayload }
  | { readonly kind: "error"; readonly message: string };

export default function SystemBootstrapPage() {
  const [connection, setConnection] = useState<ConnectionState>({
    kind: "loading",
  });

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

    fetch(`${apiUrl}/health`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const payload = (await response.json()) as HealthPayload;
        setConnection({ kind: "ok", data: payload });
      })
      .catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : "Error de conexión";
        setConnection({ kind: "error", message });
      });
  }, []);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "540px",
          backgroundColor: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "12px",
          padding: "2rem",
          boxShadow: "0 1px 3px rgba(15, 23, 42, 0.06)",
        }}
      >
        <p
          style={{
            fontSize: "0.75rem",
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#475569",
            marginBottom: "0.5rem",
          }}
        >
          Buswagen · Fase 0 Entorno Base
        </p>
        <h1
          style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1rem" }}
        >
          Estado de Arquitectura Full Stack
        </h1>

        <div
          style={{
            padding: "1rem",
            borderRadius: "8px",
            backgroundColor: "#f1f5f9",
            fontSize: "0.9rem",
            lineHeight: 1.6,
          }}
        >
          <p>
            <strong>Frontend (Next.js 15):</strong> Operativo
          </p>
          <p>
            <strong>Backend (FastAPI):</strong>{" "}
            {connection.kind === "loading" && "Verificando /health..."}
            {connection.kind === "ok" &&
              `Conectado (${connection.data.service} · env: ${connection.data.environment})`}
            {connection.kind === "error" &&
              `Sin conexión (${connection.message})`}
          </p>
          {connection.kind === "ok" && (
            <p>
              <strong>Modo Demo Comercial:</strong>{" "}
              {connection.data.demo_mode ? "Habilitado" : "Deshabilitado"}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
