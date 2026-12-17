import type { ComponentPropsWithRef } from "react";
import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type TextareaSize = "sm" | "md";
export type TextareaResize = "vertical" | "none" | "both";

export interface TextareaProps extends ComponentPropsWithRef<"textarea"> {
  readonly controlSize?: TextareaSize;
  readonly resize?: TextareaResize;
  readonly fullWidth?: boolean;
}

export function Textarea({
  controlSize = "md",
  resize = "vertical",
  fullWidth = true,
  rows = 3,
  className,
  ...rest
}: Readonly<TextareaProps>) {
  const classes = cn(
    "bw-textarea",
    `bw-textarea--${controlSize}`,
    `bw-textarea--resize-${resize}`,
    !fullWidth && "bw-textarea--auto",
    className,
  );

  return <textarea rows={rows} className={classes} {...rest} />;
}
