"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon, Button, Card } from "../atoms";
import {
  captureActiveElement,
  getFocusableElements,
  isTopOverlay,
  pushOverlay,
  restoreFocus,
  trapFocusInContainer,
} from "./overlay";
import "./organisms.css";

export interface SideDrawerProps {
  readonly open?: boolean;
  readonly title: string;
  readonly subtitle?: ReactNode;
  readonly leading?: ReactNode;
  readonly ariaLabel?: string;
  readonly closeLabel?: string;
  readonly closeDisabled?: boolean;
  readonly className?: string;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
  readonly onClose: () => void;
}

export function SideDrawer({
  open = true,
  title,
  subtitle,
  leading,
  ariaLabel,
  closeLabel,
  closeDisabled = false,
  className,
  footer,
  children,
  onClose,
}: Readonly<SideDrawerProps>) {
  const overlayId = useId();
  const titleId = `${overlayId}-title`;
  const subtitleId = `${overlayId}-subtitle`;
  const panelRef = useRef<HTMLDivElement | null>(null);

  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(closeDisabled);

  useEffect(() => {
    onCloseRef.current = onClose;
    closeDisabledRef.current = closeDisabled;
  }, [onClose, closeDisabled]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const panel = panelRef.current;
    if (!panel) {
      return;
    }

    const activePanel: HTMLDivElement = panel;
    const previouslyFocused = captureActiveElement();
    const popOverlay = pushOverlay(overlayId);
    const focusables = getFocusableElements(activePanel);
    const initialFocusTarget = focusables[0] ?? activePanel;
    initialFocusTarget.focus();

    function handleKeyDown(event: KeyboardEvent): void {
      if (!isTopOverlay(overlayId)) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (!closeDisabledRef.current) {
          onCloseRef.current();
        }
        return;
      }

      trapFocusInContainer(activePanel, event);
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      popOverlay();
      restoreFocus(previouslyFocused);
    };
  }, [open, overlayId]);

  if (!open) {
    return null;
  }

  return (
    <Card
      as="aside"
      variant="elevated"
      padding="none"
      className={cn("bw-side-drawer", className)}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
    >
      <div ref={panelRef} tabIndex={-1} className="bw-side-drawer__focus-shell">
        <header className="bw-side-drawer__header">
          {leading ? (
            <div className="bw-side-drawer__leading">{leading}</div>
          ) : null}

          <div className="bw-side-drawer__heading">
            <h2 id={titleId} className="bw-side-drawer__title">
              {title}
            </h2>
            {subtitle ? (
              <div id={subtitleId} className="bw-side-drawer__subtitle">
                {subtitle}
              </div>
            ) : null}
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="bw-side-drawer__close"
            onClick={onClose}
            disabled={closeDisabled}
            aria-label={closeLabel ?? t("common.close")}
          >
            <AppIcon name="close" />
          </Button>
        </header>

        <div className="bw-side-drawer__body">{children}</div>

        {footer ? (
          <footer className="bw-side-drawer__footer">{footer}</footer>
        ) : null}
      </div>
    </Card>
  );
}
