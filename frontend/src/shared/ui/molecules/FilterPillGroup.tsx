import { cn } from "@shared/lib/cn";
import { AppIcon, Button } from "../atoms";
import "./molecules.css";

export interface FilterPillOption<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
  readonly count?: number;
  readonly disabled?: boolean;
}

export interface FilterPillGroupProps<TValue extends string = string> {
  readonly ariaLabel: string;
  readonly options: readonly FilterPillOption<TValue>[];
  readonly value: TValue;
  readonly onChange: (nextValue: TValue) => void;
  readonly showFilterIcon?: boolean;
  readonly className?: string;
}

export function FilterPillGroup<TValue extends string = string>({
  ariaLabel,
  options,
  value,
  onChange,
  showFilterIcon = true,
  className,
}: Readonly<FilterPillGroupProps<TValue>>) {
  return (
    <fieldset className={cn("bw-filter-pills", className)}>
      <legend className="bw-sr-only">{ariaLabel}</legend>

      {showFilterIcon ? (
        <AppIcon name="filter" size={15} className="bw-filter-pills__icon" />
      ) : null}

      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <Button
            key={option.value}
            variant={isActive ? "primary" : "ghost"}
            size="xs"
            aria-pressed={isActive}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
          >
            <span>{option.label}</span>
            {option.count !== undefined ? (
              <span className="bw-filter-pills__count">({option.count})</span>
            ) : null}
          </Button>
        );
      })}
    </fieldset>
  );
}
