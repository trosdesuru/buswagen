import type { Metadata } from "next";
import type { ReactNode } from "react";
import { THEME_INIT_SCRIPT } from "@shared/lib/theme-script";
import "@shared/styles/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Buswagen | Torre de Control para Transporte de Viajeros",
  description:
    "Plataforma SaaS multi-empresa para planificación de líneas regulares, control de flota, conductores y partes operativos.",
};

interface RootLayoutProps {
  readonly children: ReactNode;
}

export default function RootLayout({ children }: Readonly<RootLayoutProps>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script
          id="bw-theme-init"
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
