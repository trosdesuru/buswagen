import { useId, type ComponentPropsWithRef } from "react";
import "./atoms.css";

export type SelectSize = "sm" | "md";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SelectProps extends Omit<
  ComponentPropsWithRef<"select">,
  "size"
> {
  readonly label: string;
  readonly options: readonly SelectOption[];
  readonly placeholder?: string;
  readonly helperText?: string;
  readonly errorMessage?: string;
  readonly controlSize?: SelectSize;
  readonly fullWidth?: boolean;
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
  "aria-describedby": ariaDescribedBy,
  ...rest
}: Readonly<SelectProps>) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const feedbackId = `${selectId}-feedback`;

  const hasError = Boolean(errorMessage);
  const feedbackText = errorMessage ?? helperText;

  const describedBy =
    [ariaDescribedBy, feedbackText ? feedbackId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  const resolvedDefaultValue =
    value === undefined && defaultValue === undefined && placeholder
      ? ""
      : defaultValue;

  const wrapperClasses = ["bw-field", fullWidth ? "bw-field--full" : ""]
    .filter(Boolean)
    .join(" ");

  const selectClasses = [
    "bw-select",
    `bw-select--${controlSize}`,
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClasses}>
      <label htmlFor={selectId} className="bw-field__label">
        <span>{label}</span>
        {required ? (
          <span className="bw-field__required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <div className="bw-select-wrapper">
        <select
          id={selectId}
          className={selectClasses}
          required={required}
          value={value}
          defaultValue={resolvedDefaultValue}
          aria-invalid={hasError || undefined}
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

        <svg
          className="bw-select__chevron"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5.5 7.75L10 12.25L14.5 7.75"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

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
