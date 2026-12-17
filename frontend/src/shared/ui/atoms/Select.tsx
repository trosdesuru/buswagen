import { useId, type ComponentPropsWithRef } from "react";
import { cn } from "@shared/lib/cn";
import type { DomainOption } from "@shared/model/session";
import { AppIcon } from "./AppIcon";
import "./atoms.css";

export type SelectSize = "sm" | "md";

export type SelectOption = DomainOption;

export interface SelectProps extends Omit<
  ComponentPropsWithRef<"select">,
  "size"
> {
  readonly options: readonly SelectOption[];
  readonly placeholder?: string;
  readonly controlSize?: SelectSize;
  readonly fullWidth?: boolean;
  // Puente transitorio para consumidores legacy; retirar tras migrar a FormField en Fase A5
  readonly label?: string;
  readonly helperText?: string;
  readonly errorMessage?: string;
}

export function Select({
  id,
  label,
  options,
  placeholder,
  helperText,
  errorMessage,
  controlSize = "md",
  fullWidth = true,
  required,
  className,
  value,
  defaultValue,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
  ...rest
}: Readonly<SelectProps>) {
  const generatedId = useId();
  const resolvedDefaultValue =
    value === undefined && defaultValue === undefined && placeholder
      ? ""
      : defaultValue;

  const selectClasses = cn("bw-select", `bw-select--${controlSize}`, className);
  const selectWrapperClasses = cn(
    "bw-select-wrapper",
    !fullWidth && "bw-select-wrapper--auto",
  );

  if (label === undefined) {
    return (
      <div className={selectWrapperClasses}>
        <select
          id={id}
          className={selectClasses}
          required={required}
          value={value}
          defaultValue={resolvedDefaultValue}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedBy}
          {...rest}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>

        <AppIcon name="sort-down" size={16} className="bw-select__chevron" />
      </div>
    );
  }

  const selectId = id ?? generatedId;
  const feedbackId = `${selectId}-feedback`;
  const hasError = Boolean(errorMessage);
  const feedbackText = errorMessage ?? helperText;
  const describedBy =
    cn(ariaDescribedBy, feedbackText ? feedbackId : undefined) || undefined;

  return (
    <div className={cn("bw-field", fullWidth && "bw-field--full")}>
      <label htmlFor={selectId} className="bw-field__label">
        <span>{label}</span>
        {required ? (
          <span className="bw-field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <div className={selectWrapperClasses}>
        <select
          id={selectId}
          className={selectClasses}
          required={required}
          value={value}
          defaultValue={resolvedDefaultValue}
          aria-invalid={ariaInvalid ?? (hasError || undefined)}
          aria-describedby={describedBy}
          {...rest}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>

        <AppIcon name="sort-down" size={16} className="bw-select__chevron" />
      </div>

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
