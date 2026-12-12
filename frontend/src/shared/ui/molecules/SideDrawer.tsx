"use client";

import { useEffect, type ReactNode } from "react";
import { cn } from "@shared/lib/cn";
import { AppIcon } from "../atoms/AppIcon";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import "./molecules.css";

export interface SideDrawerProps {
  readonly title: string;
  readonly subtitle?: ReactNode;
  readonly leading?: ReactNode;
  readonly ariaLabel?: string;
  readonly closeLabel?: string;
  readonly className?: string;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
  readonly onClose: () => void;
}

export function SideDrawer({
  title,
  subtitle,
  leading,
  ariaLabel,
  closeLabel = "Cerrar panel",
  className,
  footer,
  children,
  onClose,
}: Readonly<SideDrawerProps>) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <Card
      as="aside"
      variant="elevated"
      padding="none"
      className={cn("bw-side-drawer", className)}
      aria-label={ariaLabel ?? title}
    >
      <header className="bw-side-drawer__header">
        {leading ? (
          <div className="bw-side-drawer__leading">{leading}</div>
        ) : null}

        <div className="bw-side-drawer__heading">
          <h2 className="bw-side-drawer__title">{title}</h2>
          {subtitle ? (
            <div className="bw-side-drawer__subtitle">{subtitle}</div>
          ) : null}
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="bw-side-drawer__close"
          onClick={onClose}
          aria-label={closeLabel}
        >
          <AppIcon name="close" />
        </Button>
      </header>

      <div className="bw-side-drawer__body">{children}</div>

      {footer ? (
        <footer className="bw-side-drawer__footer">{footer}</footer>
      ) : null}
    </Card>
  );
}
