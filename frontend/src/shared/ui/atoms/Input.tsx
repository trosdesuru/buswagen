import { useId, type ComponentPropsWithRef } from "react";
import "./atoms.css";

export type InputSize = "sm" | "md";

export interface InputProps extends Omit<
  ComponentPropsWithRef<"input">,
  "size"
> {
  readonly label: string;
  readonly helperText?: string;
  readonly errorMessage?: string;
  readonly controlSize?: InputSize;
  readonly fullWidth?: boolean;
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
  "aria-describedby": ariaDescribedBy,
  ...rest
}: Readonly<InputProps>) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const feedbackId = `${inputId}-feedback`;

  const hasError = Boolean(errorMessage);
  const feedbackText = errorMessage ?? helperText;

  const describedBy =
    [ariaDescribedBy, feedbackText ? feedbackId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  const wrapperClasses = ["bw-field", fullWidth ? "bw-field--full" : ""]
    .filter(Boolean)
    .join(" ");

  const inputClasses = ["bw-input", `bw-input--${controlSize}`, className ?? ""]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClasses}>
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
        aria-invalid={hasError || undefined}
        aria-describedby={describedBy}
        {...rest}
      />

      {feedbackText ? (
        <p
          id={feedbackId}
          className={
            hasError
              ? "bw-field__feedback bw-field__feedback--error"
              : "bw-field__feedback"
          }
          role={hasError ? "alert" : undefined}
        >
          {feedbackText}
        </p>
      ) : null}
    </div>
  );
}
