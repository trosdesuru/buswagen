import type { Metadata } from "next";
import type { ReactNode } from "react";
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
      <body>{children}</body>
    </html>
  );
}
