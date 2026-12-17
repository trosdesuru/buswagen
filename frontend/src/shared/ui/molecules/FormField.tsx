import { useId, type ReactNode } from "react";
import { cn } from "@shared/lib/cn";
import "./molecules.css";

export type FormFieldLayout = "stack" | "inline";

export interface FormFieldControlProps {
  readonly id: string;
  readonly required?: boolean;
  readonly "aria-invalid"?: true;
  readonly "aria-describedby"?: string;
}

export interface FormFieldProps {
  readonly id?: string;
  readonly label: string;
  readonly required?: boolean;
  readonly helperText?: string;
  readonly errorMessage?: string;
  readonly layout?: FormFieldLayout;
  readonly fullWidth?: boolean;
  readonly className?: string;
  readonly children:
    ReactNode | ((controlProps: FormFieldControlProps) => ReactNode);
}

export function FormField({
  id,
  label,
  required = false,
  helperText,
  errorMessage,
  layout = "stack",
  fullWidth = true,
  className,
  children,
}: Readonly<FormFieldProps>) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const hasError = Boolean(errorMessage);
  const errorId = hasError ? `${controlId}-error` : undefined;
  const helperId = helperText ? `${controlId}-helper` : undefined;
  const describedBy = cn(errorId, helperId) || undefined;

  const controlProps: FormFieldControlProps = {
    id: controlId,
    required: required || undefined,
    "aria-invalid": hasError ? true : undefined,
    "aria-describedby": describedBy,
  };

  const renderedControl =
    typeof children === "function" ? children(controlProps) : children;

  const labelElement = (
    <label htmlFor={controlId} className="bw-form-field__label">
      <span>{label}</span>
      {required ? (
        <span className="bw-form-field__required" aria-hidden="true">
          *
        </span>
      ) : null}
    </label>
  );

  return (
    <div
      className={cn(
        "bw-form-field",
        `bw-form-field--${layout}`,
        fullWidth && "bw-form-field--full",
        className,
      )}
    >
      {layout === "inline" ? (
        <div className="bw-form-field__inline-row">
          {renderedControl}
          {labelElement}
        </div>
      ) : (
        <>
          {labelElement}
          {renderedControl}
        </>
      )}

      {errorMessage ? (
        <p
          id={errorId}
          className="bw-form-field__feedback bw-form-field__feedback--error"
          role="alert"
        >
          {errorMessage}
        </p>
      ) : null}

      {helperText ? (
        <p id={helperId} className="bw-form-field__feedback">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
