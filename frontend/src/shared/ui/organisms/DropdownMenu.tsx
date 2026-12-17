"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@shared/lib/cn";
import { AppIcon } from "../atoms";
import { isTopOverlay, pushOverlay, restoreFocus } from "./overlay";
import "./organisms.css";

type MenuFocusTarget = "first" | "last";

const MENU_NAV_KEYS = new Set(["ArrowDown", "ArrowUp", "Home", "End"]);

function isEnabledMenuItem(element: Element): element is HTMLElement {
  if (typeof HTMLElement === "undefined" || !(element instanceof HTMLElement)) {
    return false;
  }
  if (element instanceof HTMLButtonElement && element.disabled) {
    return false;
  }
  return element.getAttribute("aria-disabled") !== "true";
}

function getEnabledMenuItems(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll('[role="menuitem"]')).filter(
    isEnabledMenuItem,
  );
}

interface DropdownMenuContextValue {
  readonly open: boolean;
  readonly triggerId: string;
  readonly menuId: string;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly contentRef: RefObject<HTMLDivElement | null>;
  readonly openMenu: (focusTarget?: MenuFocusTarget) => void;
  readonly toggleOpen: () => void;
  readonly closeMenu: (restoreTriggerFocus?: boolean) => void;
  readonly handleItemKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
}

const DropdownMenuContext = createContext<DropdownMenuContextValue | null>(
  null,
);

function useDropdownMenuContext(): DropdownMenuContextValue {
  const context = useContext(DropdownMenuContext);
  if (!context) {
    throw new Error(
      "Los subcomponentes de DropdownMenu deben usarse dentro de <DropdownMenu>.",
    );
  }
  return context;
}

export interface DropdownMenuProps {
  readonly open?: boolean;
  readonly onOpenChange?: (nextOpen: boolean) => void;
  readonly className?: string;
  readonly children: ReactNode;
}

export function DropdownMenu({
  open: controlledOpen,
  onOpenChange,
  className,
  children,
}: Readonly<DropdownMenuProps>) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState<boolean>(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusRef = useRef<MenuFocusTarget>("first");
  const overlayId = useId();
  const triggerId = `${overlayId}-trigger`;
  const menuId = `${overlayId}-menu`;

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange],
  );

  const openMenu = useCallback(
    (focusTarget: MenuFocusTarget = "first") => {
      pendingFocusRef.current = focusTarget;
      setOpen(true);
    },
    [setOpen],
  );

  const closeMenu = useCallback(
    (restoreTriggerFocus = false) => {
      setOpen(false);
      if (restoreTriggerFocus) {
        restoreFocus(triggerRef.current);
      }
    },
    [setOpen],
  );

  const toggleOpen = useCallback(() => {
    if (open) {
      closeMenu(false);
      return;
    }
    openMenu("first");
  }, [open, closeMenu, openMenu]);

  const handleItemKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if (event.key === "Tab") {
        closeMenu(false);
        return;
      }

      if (!MENU_NAV_KEYS.has(event.key)) {
        return;
      }

      const content = contentRef.current;
      if (!content) {
        return;
      }

      const items = getEnabledMenuItems(content);
      if (items.length === 0) {
        return;
      }

      event.preventDefault();

      const currentIndex = items.indexOf(event.currentTarget);
      let nextIndex = 0;

      if (event.key === "ArrowDown") {
        nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
      } else if (event.key === "ArrowUp") {
        nextIndex =
          currentIndex === -1
            ? items.length - 1
            : (currentIndex - 1 + items.length) % items.length;
      } else if (event.key === "End") {
        nextIndex = items.length - 1;
      }

      items[nextIndex]?.focus();
    },
    [closeMenu],
  );

  useEffect(() => {
    if (!open) {
      return;
    }

    const popOverlay = pushOverlay(overlayId);
    const content = contentRef.current;
    if (content) {
      const items = getEnabledMenuItems(content);
      const focusTarget =
        pendingFocusRef.current === "last" ? items.at(-1) : items[0];
      (focusTarget ?? content).focus();
    }
    pendingFocusRef.current = "first";

    function handlePointerDown(event: PointerEvent): void {
      const target = event.target;
      if (
        rootRef.current &&
        target instanceof Node &&
        !rootRef.current.contains(target)
      ) {
        closeMenu(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape" && isTopOverlay(overlayId)) {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      popOverlay();
    };
  }, [open, overlayId, closeMenu]);

  const contextValue = useMemo<DropdownMenuContextValue>(
    () => ({
      open,
      triggerId,
      menuId,
      triggerRef,
      contentRef,
      openMenu,
      toggleOpen,
      closeMenu,
      handleItemKeyDown,
    }),
    [
      open,
      triggerId,
      menuId,
      openMenu,
      toggleOpen,
      closeMenu,
      handleItemKeyDown,
    ],
  );

  return (
    <DropdownMenuContext.Provider value={contextValue}>
      <div ref={rootRef} className={cn("bw-dropdown", className)}>
        {children}
      </div>
    </DropdownMenuContext.Provider>
  );
}

export interface DropdownMenuTriggerProps {
  readonly ariaLabel?: string;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

export function DropdownMenuTrigger({
  ariaLabel,
  disabled = false,
  className,
  children,
}: Readonly<DropdownMenuTriggerProps>) {
  const { open, triggerId, menuId, triggerRef, openMenu, toggleOpen } =
    useDropdownMenuContext();

  function handleKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>): void {
    if (disabled) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      openMenu("first");
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      openMenu("last");
    }
  }

  return (
    <button
      ref={triggerRef}
      id={triggerId}
      type="button"
      disabled={disabled}
      className={cn("bw-dropdown__trigger", className)}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      aria-label={ariaLabel}
      onClick={toggleOpen}
      onKeyDown={handleKeyDown}
    >
      {children}
    </button>
  );
}

export type DropdownMenuSide = "top" | "bottom";
export type DropdownMenuAlign = "start" | "end";

export interface DropdownMenuContentProps {
  readonly side?: DropdownMenuSide;
  readonly align?: DropdownMenuAlign;
  readonly ariaLabel?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function DropdownMenuContent({
  side = "bottom",
  align = "start",
  ariaLabel,
  className,
  children,
}: Readonly<DropdownMenuContentProps>) {
  const { open, triggerId, menuId, contentRef } = useDropdownMenuContext();

  if (!open) {
    return null;
  }

  return (
    <div
      ref={contentRef}
      id={menuId}
      role="menu"
      tabIndex={-1}
      aria-labelledby={ariaLabel ? undefined : triggerId}
      aria-label={ariaLabel}
      className={cn(
        "bw-dropdown__content",
        `bw-dropdown__content--${side}`,
        `bw-dropdown__content--align-${align}`,
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface DropdownMenuLabelProps {
  readonly className?: string;
  readonly children: ReactNode;
}

export function DropdownMenuLabel({
  className,
  children,
}: Readonly<DropdownMenuLabelProps>) {
  return <div className={cn("bw-dropdown__label", className)}>{children}</div>;
}

export function DropdownMenuSeparator() {
  return <hr className="bw-dropdown__separator" />;
}

export interface DropdownMenuItemProps {
  readonly icon?: ReactNode;
  readonly href?: string;
  readonly checked?: boolean;
  readonly destructive?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
  readonly onSelect?: () => void;
}

export function DropdownMenuItem({
  icon,
  href,
  checked,
  destructive = false,
  disabled = false,
  className,
  children,
  onSelect,
}: Readonly<DropdownMenuItemProps>) {
  const { closeMenu, handleItemKeyDown } = useDropdownMenuContext();

  const itemClasses = cn(
    "bw-dropdown__item",
    destructive && "bw-dropdown__item--destructive",
    checked && "bw-dropdown__item--checked",
    className,
  );

  const innerContent = (
    <>
      {icon ? (
        <span className="bw-dropdown__item-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="bw-dropdown__item-text">{children}</span>
      {checked ? (
        <AppIcon
          name="check"
          size={14}
          stroke={2}
          className="bw-dropdown__item-check"
        />
      ) : null}
    </>
  );

  if (href && !disabled) {
    return (
      <Link
        href={href}
        role="menuitem"
        tabIndex={-1}
        className={itemClasses}
        onKeyDown={handleItemKeyDown}
        onClick={() => {
          closeMenu(false);
          onSelect?.();
        }}
      >
        {innerContent}
      </Link>
    );
  }

  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      disabled={disabled}
      className={itemClasses}
      onKeyDown={handleItemKeyDown}
      onClick={() => {
        if (disabled) {
          return;
        }
        closeMenu(true);
        onSelect?.();
      }}
    >
      {innerContent}
    </button>
  );
}
