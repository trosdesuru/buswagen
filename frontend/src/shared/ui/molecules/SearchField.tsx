import { useId } from "react";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon, Input } from "../atoms";
import "./molecules.css";

export interface SearchFieldProps {
  readonly id?: string;
  readonly label: string;
  readonly value: string;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly onChange: (value: string) => void;
}

export function SearchField({
  id,
  label,
  value,
  placeholder,
  disabled = false,
  className,
  onChange,
}: Readonly<SearchFieldProps>) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const resolvedPlaceholder = placeholder ?? t("common.searchPlaceholder");

  return (
    <div className={cn("bw-search-field", className)}>
      <label htmlFor={inputId} className="bw-sr-only">
        {label}
      </label>
      <AppIcon name="search" className="bw-search-field__icon" />
      <Input
        id={inputId}
        className="bw-search-field__input"
        controlSize="sm"
        type="search"
        placeholder={resolvedPlaceholder}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
