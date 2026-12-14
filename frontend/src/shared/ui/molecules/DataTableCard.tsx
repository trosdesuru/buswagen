import type { ReactNode } from "react";
import { cn } from "@shared/lib/cn";
import { AppIcon } from "../atoms/AppIcon";
import { Button } from "../atoms/Button";
import { Card } from "../atoms/Card";
import { Skeleton } from "../atoms/Skeleton";
import { SearchField } from "./SearchField";
import "./molecules.css";

export type SortDirection = "asc" | "desc";
export type DataTableColumnAlign = "left" | "center" | "right";

export interface DataTableColumn<TSortKey extends string = string> {
  readonly id: string;
  readonly label: string;
  readonly sortKey?: TSortKey;
  readonly align?: DataTableColumnAlign;
  readonly visuallyHidden?: boolean;
}

export interface DataTableSearchConfig {
  readonly label: string;
  readonly placeholder?: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}

export interface DataTableCardProps<TSortKey extends string = string> {
  readonly title: string;
  readonly subtitle?: string;
  readonly titleBadge?: ReactNode;
  readonly ariaLabel?: string;
  readonly columns: readonly DataTableColumn<TSortKey>[];
  readonly sortKey?: TSortKey;
  readonly sortDirection?: SortDirection;
  readonly onSort?: (columnKey: TSortKey) => void;
  readonly search?: DataTableSearchConfig;
  readonly actions?: ReactNode;
  readonly isLoading?: boolean;
  readonly skeletonRows?: number;
  readonly isEmpty?: boolean;
  readonly emptyMessage?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

function resolveAriaSort<TSortKey extends string>(
  columnSortKey: TSortKey | undefined,
  activeSortKey: TSortKey | undefined,
  sortDirection: SortDirection,
): "ascending" | "descending" | "none" | undefined {
  if (!columnSortKey) {
    return undefined;
  }
  if (columnSortKey !== activeSortKey) {
    return "none";
  }
  return sortDirection === "asc" ? "ascending" : "descending";
}

function getColumnAlignClass(align?: DataTableColumnAlign): string | undefined {
  if (align === "center") {
    return "bw-data-table__cell--center";
  }
  if (align === "right") {
    return "bw-data-table__cell--right";
  }
  return undefined;
}

interface DataTableHeaderCellProps<TSortKey extends string> {
  readonly column: DataTableColumn<TSortKey>;
  readonly activeSortKey?: TSortKey;
  readonly sortDirection: SortDirection;
  readonly onSort?: (columnKey: TSortKey) => void;
}

function DataTableHeaderCell<TSortKey extends string>({
  column,
  activeSortKey,
  sortDirection,
  onSort,
}: Readonly<DataTableHeaderCellProps<TSortKey>>) {
  const { sortKey: columnSortKey } = column;
  const isActive =
    columnSortKey !== undefined && columnSortKey === activeSortKey;

  let headerContent: ReactNode;
  if (column.visuallyHidden) {
    headerContent = <span className="bw-sr-only">{column.label}</span>;
  } else if (columnSortKey && onSort) {
    headerContent = (
      <Button
        variant="borderless"
        size="xs"
        className="bw-data-table__sort-btn"
        onClick={() => onSort(columnSortKey)}
      >
        <span>{column.label}</span>
        <span className="bw-data-table__sort-icons" aria-hidden="true">
          <AppIcon
            name="sort-up"
            className={cn(
              isActive &&
                sortDirection === "asc" &&
                "bw-data-table__sort-icon--active",
            )}
          />
          <AppIcon
            name="sort-down"
            className={cn(
              isActive &&
                sortDirection === "desc" &&
                "bw-data-table__sort-icon--active",
            )}
          />
        </span>
      </Button>
    );
  } else {
    headerContent = <span>{column.label}</span>;
  }

  return (
    <th
      scope="col"
      className={getColumnAlignClass(column.align)}
      aria-sort={resolveAriaSort(columnSortKey, activeSortKey, sortDirection)}
    >
      {headerContent}
    </th>
  );
}

export function DataTableCard<TSortKey extends string = string>({
  title,
  subtitle,
  titleBadge,
  ariaLabel,
  columns,
  sortKey,
  sortDirection = "asc",
  onSort,
  search,
  actions,
  isLoading = false,
  skeletonRows = 4,
  isEmpty = false,
  emptyMessage = "No hay registros disponibles.",
  className,
  children,
}: Readonly<DataTableCardProps<TSortKey>>) {
  const skeletonIndices = Array.from(
    { length: skeletonRows },
    (_, index) => index,
  );

  return (
    <Card
      as="section"
      variant="default"
      padding="none"
      className={cn("bw-data-table-card", className)}
      aria-label={ariaLabel ?? title}
    >
      <header className="bw-data-table-card__header">
        <div className="bw-data-table-card__heading">
          <div className="bw-data-table-card__title-row">
            <h2 className="bw-data-table-card__title">{title}</h2>
            {titleBadge ?? null}
          </div>
          {subtitle ? (
            <p className="bw-data-table-card__subtitle">{subtitle}</p>
          ) : null}
        </div>

        {search || actions ? (
          <div className="bw-data-table-card__toolbar">
            {search ? (
              <SearchField
                label={search.label}
                placeholder={search.placeholder}
                value={search.value}
                onChange={search.onChange}
              />
            ) : null}
            {actions ?? null}
          </div>
        ) : null}
      </header>

      <div className="bw-data-table-card__scroll">
        {isLoading ? (
          <div className="bw-data-table-card__skeleton">
            {skeletonIndices.map((rowIndex) => (
              <Skeleton key={rowIndex} height="2.75rem" />
            ))}
          </div>
        ) : (
          <>
            <table className="bw-data-table">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <DataTableHeaderCell
                      key={column.id}
                      column={column}
                      activeSortKey={sortKey}
                      sortDirection={sortDirection}
                      onSort={onSort}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>{children}</tbody>
            </table>

            {isEmpty ? (
              <p className="bw-data-table-card__empty">{emptyMessage}</p>
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}
