import type { ComponentPropsWithRef } from "react";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon } from "./AppIcon";
import "./atoms.css";

export type ButtonVariant =
  "primary" | "secondary" | "ghost" | "danger" | "borderless" | "dots-vertical";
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
    ariaLabel ?? (isIconOnly ? t("common.moreOptions") : undefined);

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
        <AppIcon name="dots-vertical" className="bw-button__icon" />
      ) : null}

      {isIconOnly ? null : (
        <>
          {children}
          {showDropdownIcon ? (
            <AppIcon name="selector" className="bw-button__icon" />
          ) : null}
        </>
      )}
    </button>
  );
}
