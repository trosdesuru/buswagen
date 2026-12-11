import { IconChevronDown } from "@tabler/icons-react";
import { useId, type ComponentPropsWithRef } from "react";
import { cn } from "@shared/lib/cn";
import "./atoms.css";

export type SelectSize = "sm" | "md";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SelectProps
  extends Omit<ComponentPropsWithRef<"select">, "size"> {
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
    cn(ariaDescribedBy, feedbackText ? feedbackId : undefined) || undefined;

  const resolvedDefaultValue =
    value === undefined && defaultValue === undefined && placeholder
      ? ""
      : defaultValue;

  const wrapperClasses = cn("bw-field", fullWidth && "bw-field--full");
  const selectClasses = cn("bw-select", `bw-select--${controlSize}`, className);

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

        <IconChevronDown
          className="bw-select__chevron"
          stroke={1.75}
          aria-hidden="true"
        />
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
