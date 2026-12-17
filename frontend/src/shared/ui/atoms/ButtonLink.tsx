import Link from "next/link";
import type { ComponentPropsWithRef } from "react";
import { cn } from "@shared/lib/cn";
import type { ButtonSize, ButtonVariant } from "./Button";
import "./atoms.css";

export type ButtonLinkVariant = Exclude<ButtonVariant, "dots-vertical">;
export type ButtonLinkSize = ButtonSize;

export type ButtonLinkProps = ComponentPropsWithRef<typeof Link> & {
  readonly variant?: ButtonLinkVariant;
  readonly size?: ButtonLinkSize;
  readonly fullWidth?: boolean;
};

export function ButtonLink({
  variant = "secondary",
  size = "sm",
  fullWidth = false,
  className,
  children,
  ...rest
}: Readonly<ButtonLinkProps>) {
  const classes = cn(
    "bw-button",
    `bw-button--${variant}`,
    `bw-button--${size}`,
    fullWidth && "bw-button--full",
    className,
  );

  return (
    <Link className={classes} {...rest}>
      {children}
    </Link>
  );
}
