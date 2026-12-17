import type { ComponentPropsWithRef } from "react";
import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type CheckboxSize = "sm" | "md";

export interface CheckboxProps extends Omit<
  ComponentPropsWithRef<"input">,
  "type" | "size"
> {
  readonly controlSize?: CheckboxSize;
}

export function Checkbox({
  controlSize = "md",
  className,
  ...rest
}: Readonly<CheckboxProps>) {
  const classes = cn("bw-checkbox", `bw-checkbox--${controlSize}`, className);

  return <input type="checkbox" className={classes} {...rest} />;
}
