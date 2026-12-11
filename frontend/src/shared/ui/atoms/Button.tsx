import { IconDotsVertical, IconSelector } from "@tabler/icons-react";
import type { ComponentPropsWithRef } from "react";
import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "borderless"
  | "dots-vertical";
export type ButtonSize = "xs" | "sm" | "md";

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly fullWidth?: boolean;
  readonly isLoading?: boolean;
  readonly icon?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  isLoading = false,
  icon = false,
  disabled,
  type = "button",
  className,
  children,
  "aria-label": ariaLabel,
  ...rest
}: Readonly<ButtonProps>) {
  const isDisabled = Boolean(disabled || isLoading);
  const isIconOnly = variant === "dots-vertical";
  const showDotsIcon = isIconOnly && !isLoading;
  const showDropdownIcon = variant === "borderless" && icon;
  const resolvedAriaLabel =
    ariaLabel ?? (isIconOnly ? "Más opciones" : undefined);

  const classes = cn(
    "bw-button",
    `bw-button--${variant}`,
    `bw-button--${size}`,
    fullWidth && "bw-button--full",
    isLoading && "bw-button--loading",
    className,
  );

  return (
    <button
      type={type}
      className={classes}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      aria-label={resolvedAriaLabel}
      {...rest}
    >
      {isLoading ? (
        <span className="bw-button__spinner" aria-hidden="true" />
      ) : null}

      {showDotsIcon ? (
        <IconDotsVertical
          className="bw-button__icon"
          stroke={1.75}
          aria-hidden="true"
        />
      ) : null}

      {isIconOnly ? null : (
        <>
          {children}
          {showDropdownIcon ? (
            <IconSelector
              className="bw-button__icon"
              stroke={1.75}
              aria-hidden="true"
            />
          ) : null}
        </>
      )}
    </button>
  );
}
