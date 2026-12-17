"use client";

import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type SyntheticEvent,
} from "react";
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

export type ModalSize = "sm" | "md" | "lg";

export interface ModalProps {
  readonly open?: boolean;
  readonly title: string;
  readonly subtitle?: ReactNode;
  readonly leading?: ReactNode;
  readonly size?: ModalSize;
  readonly ariaLabel?: string;
  readonly closeLabel?: string;
  readonly closeDisabled?: boolean;
  readonly closeOnBackdropClick?: boolean;
  readonly footer?: ReactNode;
  readonly className?: string;
  readonly children: ReactNode;
  readonly onClose: () => void;
}

export function Modal({
  open = true,
  title,
  subtitle,
  leading,
  size = "md",
  ariaLabel,
  closeLabel,
  closeDisabled = false,
  closeOnBackdropClick = true,
  footer,
  className,
  children,
  onClose,
}: Readonly<ModalProps>) {
  const overlayId = useId();
  const titleId = `${overlayId}-title`;
  const subtitleId = `${overlayId}-subtitle`;
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(closeDisabled);
  const closeOnBackdropClickRef = useRef(closeOnBackdropClick);

  useEffect(() => {
    onCloseRef.current = onClose;
    closeDisabledRef.current = closeDisabled;
    closeOnBackdropClickRef.current = closeOnBackdropClick;
  }, [onClose, closeDisabled, closeOnBackdropClick]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    const previouslyFocused = captureActiveElement();
    const popOverlay = pushOverlay(overlayId);

    if (!dialog.open) {
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    }

    const focusTargetContainer = panelRef.current ?? dialog;
    const focusables = getFocusableElements(focusTargetContainer);
    const initialFocusTarget = focusables[0] ?? focusTargetContainer;
    initialFocusTarget.focus();

    function handleKeyDown(event: KeyboardEvent): void {
      if (!isTopOverlay(overlayId)) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        if (!closeDisabledRef.current) {
          onCloseRef.current();
        }
        return;
      }

      trapFocusInContainer(focusTargetContainer, event);
    }

    function handleBackdropClick(event: MouseEvent): void {
      if (
        !closeOnBackdropClickRef.current ||
        closeDisabledRef.current ||
        !isTopOverlay(overlayId)
      ) {
        return;
      }

      if (event.target === dialog) {
        onCloseRef.current();
      }
    }

    dialog.addEventListener("keydown", handleKeyDown);
    dialog.addEventListener("click", handleBackdropClick);

    return () => {
      dialog.removeEventListener("keydown", handleKeyDown);
      dialog.removeEventListener("click", handleBackdropClick);
      popOverlay();

      if (dialog.open) {
        if (typeof dialog.close === "function") {
          dialog.close();
        } else {
          dialog.removeAttribute("open");
        }
      }

      restoreFocus(previouslyFocused);
    };
  }, [open, overlayId]);

  if (!open) {
    return null;
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>): void {
    event.preventDefault();
    if (!closeDisabledRef.current && isTopOverlay(overlayId)) {
      onCloseRef.current();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabel ? undefined : titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      className={cn("bw-modal", `bw-modal--${size}`, className)}
      onCancel={handleCancel}
    >
      <div ref={panelRef} tabIndex={-1} className="bw-modal__focus-shell">
        <Card variant="elevated" padding="none" className="bw-modal__panel">
          <header className="bw-modal__header">
            <div className="bw-modal__heading">
              {leading ? (
                <div className="bw-modal__leading">{leading}</div>
              ) : null}
              <div className="bw-modal__titles">
                <h2 id={titleId} className="bw-modal__title">
                  {title}
                </h2>
                {subtitle ? (
                  <div id={subtitleId} className="bw-modal__subtitle">
                    {subtitle}
                  </div>
                ) : null}
              </div>
            </div>

            <Button
              variant="ghost"
              size="sm"
              className="bw-modal__close"
              onClick={onClose}
              disabled={closeDisabled}
              aria-label={closeLabel ?? t("common.close")}
            >
              <AppIcon name="close" />
            </Button>
          </header>

          <div className="bw-modal__body">{children}</div>

          {footer ? (
            <footer className="bw-modal__footer">{footer}</footer>
          ) : null}
        </Card>
      </div>
    </dialog>
  );
}
