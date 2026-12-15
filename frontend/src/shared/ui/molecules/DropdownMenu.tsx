"use client";

import { IconCheck } from "@tabler/icons-react";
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
  type ReactNode,
} from "react";
import { cn } from "@shared/lib/cn";
import "./molecules.css";

interface DropdownMenuContextValue {
  readonly open: boolean;
  readonly triggerId: string;
  readonly menuId: string;
  readonly toggleOpen: () => void;
  readonly closeMenu: () => void;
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
  const triggerId = useId();
  const menuId = useId();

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

  const toggleOpen = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);

  const closeMenu = useCallback(() => {
    setOpen(false);
  }, [setOpen]);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handlePointerDown(event: PointerEvent): void {
      const target = event.target;
      if (
        rootRef.current &&
        target instanceof Node &&
        !rootRef.current.contains(target)
      ) {
        closeMenu();
      }
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        closeMenu();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, closeMenu]);

  const contextValue = useMemo<DropdownMenuContextValue>(
    () => ({
      open,
      triggerId,
      menuId,
      toggleOpen,
      closeMenu,
    }),
    [open, triggerId, menuId, toggleOpen, closeMenu],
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
  readonly className?: string;
  readonly children: ReactNode;
}

export function DropdownMenuTrigger({
  ariaLabel,
  className,
  children,
}: Readonly<DropdownMenuTriggerProps>) {
  const { open, triggerId, menuId, toggleOpen } = useDropdownMenuContext();

  return (
    <button
      id={triggerId}
      type="button"
      className={cn("bw-dropdown__trigger", className)}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={open ? menuId : undefined}
      aria-label={ariaLabel}
      onClick={toggleOpen}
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
  const { open, triggerId, menuId } = useDropdownMenuContext();

  if (!open) {
    return null;
  }

  return (
    <div
      id={menuId}
      role="menu"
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
  const { closeMenu } = useDropdownMenuContext();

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
        <IconCheck
          className="bw-dropdown__item-check"
          size={14}
          stroke={2}
          aria-hidden="true"
        />
      ) : null}
    </>
  );

  if (href && !disabled) {
    return (
      <Link
        href={href}
        role="menuitem"
        className={itemClasses}
        onClick={() => {
          onSelect?.();
          closeMenu();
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
      disabled={disabled}
      className={itemClasses}
      onClick={() => {
        if (disabled) {
          return;
        }
        onSelect?.();
        closeMenu();
      }}
    >
      {innerContent}
    </button>
  );
}
