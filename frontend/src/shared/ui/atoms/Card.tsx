import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type CardVariant = "default" | "subtle" | "elevated";
export type CardPadding = "none" | "md" | "lg";
export type CardElement = "div" | "section" | "article" | "aside";

export interface CardProps extends ComponentPropsWithoutRef<"div"> {
  readonly variant?: CardVariant;
  readonly padding?: CardPadding;
  readonly as?: CardElement;
}

export function Card({
  variant = "default",
  padding = "md",
  as: Component = "div",
  className,
  children,
  ...rest
}: Readonly<CardProps>) {
  const classes = cn(
    "bw-card",
    `bw-card--${variant}`,
    `bw-card--pad-${padding}`,
    className,
  );

  return (
    <Component className={classes} {...rest}>
      {children}
    </Component>
  );
}
