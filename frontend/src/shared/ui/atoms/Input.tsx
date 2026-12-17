import { useId, type ComponentPropsWithRef } from "react";
import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type InputSize = "sm" | "md";

export interface InputProps extends Omit<
  ComponentPropsWithRef<"input">,
  "size"
> {
  readonly controlSize?: InputSize;
  readonly fullWidth?: boolean;
  // Puente transitorio para consumidores legacy; retirar tras migrar a FormField en Fase A5
  readonly label?: string;
  readonly helperText?: string;
  readonly errorMessage?: string;
}

export function Input({
  id,
  label,
  helperText,
  errorMessage,
  controlSize = "md",
  fullWidth = true,
  required,
  className,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  ...rest
}: Readonly<InputProps>) {
  const generatedId = useId();
  const inputClasses = cn(
    "bw-input",
    `bw-input--${controlSize}`,
    !fullWidth && "bw-input--auto",
    className,
  );

  if (label === undefined) {
    return (
      <input
        id={id}
        className={inputClasses}
        required={required}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        {...rest}
      />
    );
  }

  const inputId = id ?? generatedId;
  const feedbackId = `${inputId}-feedback`;
  const hasError = Boolean(errorMessage);
  const feedbackText = errorMessage ?? helperText;
  const describedBy =
    cn(ariaDescribedBy, feedbackText ? feedbackId : undefined) || undefined;

  return (
    <div className={cn("bw-field", fullWidth && "bw-field--full")}>
      <label htmlFor={inputId} className="bw-field__label">
        <span>{label}</span>
        {required ? (
          <span className="bw-field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <input
        id={inputId}
        className={inputClasses}
        required={required}
        aria-invalid={ariaInvalid ?? (hasError || undefined)}
        aria-describedby={describedBy}
        {...rest}
      />

      {feedbackText ? (
        <p
          id={feedbackId}
          className={cn(
            "bw-field__feedback",
            hasError && "bw-field__feedback--error",
          )}
          role={hasError ? "alert" : undefined}
        >
          {feedbackText}
        </p>
      ) : null}
    </div>
  );
}
