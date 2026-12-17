import { cn } from "@shared/lib/cn";
import { KpiCard, type KpiCardProps } from "../molecules";
import "./organisms.css";

export type KpiStripColumns = 2 | 3 | 4;

export interface KpiStripItem extends KpiCardProps {
  readonly id: string;
}

export interface KpiStripProps {
  readonly ariaLabel: string;
  readonly items: readonly KpiStripItem[];
  readonly columns?: KpiStripColumns;
  readonly isLoading?: boolean;
  readonly className?: string;
}

export function KpiStrip({
  ariaLabel,
  items,
  columns = 4,
  isLoading = false,
  className,
}: Readonly<KpiStripProps>) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn("bw-kpi-strip", `bw-kpi-strip--cols-${columns}`, className)}
    >
      {items.map(({ id, isLoading: itemLoading, ...cardProps }) => (
        <KpiCard key={id} {...cardProps} isLoading={isLoading || itemLoading} />
      ))}
    </section>
  );
}
