import { cn } from "@shared/lib/cn";
import { AppIcon } from "../atoms/AppIcon";
import { Input } from "../atoms/Input";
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
  placeholder = "Buscar...",
  disabled = false,
  className,
  onChange,
}: Readonly<SearchFieldProps>) {
  return (
    <div className={cn("bw-search-field", className)}>
      <AppIcon name="search" className="bw-search-field__icon" />
      <Input
        id={id}
        className="bw-search-field__input"
        controlSize="sm"
        type="search"
        label={label}
        aria-label={label}
        placeholder={placeholder}
        disabled={disabled}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
