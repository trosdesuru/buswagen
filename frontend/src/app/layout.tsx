import type { Metadata } from "next";
import type { ReactNode } from "react";
import { fontVariablesClassName } from "@shared/styles/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Buswagen | Torre de Control para Transporte de Viajeros",
  description:
    "Plataforma SaaS multi-empresa para planificación de líneas regulares, control de flota, conductores y partes operativos.",
};

interface RootLayoutProps {
  readonly children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="es" className={fontVariablesClassName} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
