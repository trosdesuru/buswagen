import type { ComponentPropsWithRef } from "react";
import "./atoms.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly fullWidth?: boolean;
  readonly isLoading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  isLoading = false,
  disabled,
  type = "button",
  className,
  children,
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
      {...rest}
    >
      {isLoading ? (
        <span className="bw-button__spinner" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
}
