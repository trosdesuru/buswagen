import type { ComponentPropsWithRef } from "react";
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

  const classes = [
    "bw-button",
    `bw-button--${variant}`,
    `bw-button--${size}`,
    fullWidth ? "bw-button--full" : "",
    isLoading ? "bw-button--loading" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      aria-label={
        ariaLabel ??
        (variant === "dots-vertical" ? "Más opciones" : undefined)
      }
      {...rest}
    >
      {isLoading ? (
        <span className="bw-button__spinner" aria-hidden="true" />
      ) : null}
      {variant === "dots-vertical" ? (
        isLoading ? null : (
          <span className="bw-button__dots-icon" aria-hidden="true" />
        )
      ) : (
        <>
          {children}
          {variant === "borderless" && icon ? (
            <span className="bw-button__dropdown-icon" aria-hidden="true" />
          ) : null}
        </>
      )}
    </button>
  );
}
