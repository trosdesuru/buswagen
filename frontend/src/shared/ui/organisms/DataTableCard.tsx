"use client";

import { Children, useState, type ReactNode } from "react";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import { AppIcon, Button, Card, Skeleton } from "../atoms";
import { EmptyState, SearchField } from "../molecules";
import "./organisms.css";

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
  readonly emptyDescription?: string;
  readonly emptyAction?: ReactNode;
  readonly pageSize?: number;
  readonly page?: number;
  readonly defaultPage?: number;
  readonly totalItems?: number;
  readonly onPageChange?: (nextPage: number) => void;
  readonly disablePagination?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

const DEFAULT_PAGE_SIZE = 25;

function getColumnAlignClass(align?: DataTableColumnAlign): string | undefined {
  if (align === "center") {
    return "bw-data-table__cell--center";
  }
  if (align === "right") {
    return "bw-data-table__cell--right";
  }
  return undefined;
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

function resolveSafePositiveInt(value: number, fallback: number): number {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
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
  const columnSortKey = column.sortKey;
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
  emptyMessage,
  emptyDescription,
  emptyAction,
  pageSize = DEFAULT_PAGE_SIZE,
  page: controlledPage,
  defaultPage = 1,
  totalItems,
  onPageChange,
  disablePagination = false,
  className,
  children,
}: Readonly<DataTableCardProps<TSortKey>>) {
  const [uncontrolledPage, setUncontrolledPage] = useState<number>(() =>
    resolveSafePositiveInt(defaultPage, 1),
  );

  const safePageSize = resolveSafePositiveInt(pageSize, DEFAULT_PAGE_SIZE);
  const childRows = Children.toArray(children);
  const isServerPaginated = totalItems !== undefined;
  const resolvedTotalItems = isServerPaginated
    ? Math.max(0, Math.floor(Number.isFinite(totalItems) ? totalItems : 0))
    : childRows.length;

  const totalPages = Math.max(1, Math.ceil(resolvedTotalItems / safePageSize));
  const isControlledPage = controlledPage !== undefined;
  const rawPage = isControlledPage ? controlledPage : uncontrolledPage;
  const safePage = Math.min(totalPages, resolveSafePositiveInt(rawPage, 1));

  const startIndex = (safePage - 1) * safePageSize;
  const visibleRows =
    disablePagination || isServerPaginated
      ? children
      : childRows.slice(startIndex, startIndex + safePageSize);

  const rangeStart = resolvedTotalItems === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(resolvedTotalItems, startIndex + safePageSize);
  const showPagination =
    !disablePagination &&
    !isLoading &&
    !isEmpty &&
    resolvedTotalItems > safePageSize;

  const skeletonIndices = Array.from(
    { length: resolveSafePositiveInt(skeletonRows, 4) },
    (_, index) => index,
  );

  function goToPage(nextPage: number): void {
    const clampedPage = Math.min(totalPages, Math.max(1, nextPage));
    if (!isControlledPage) {
      setUncontrolledPage(clampedPage);
    }
    onPageChange?.(clampedPage);
  }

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
          <div className="bw-data-table-card__skeleton" aria-busy="true">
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
              <tbody>{visibleRows}</tbody>
            </table>

            {isEmpty ? (
              <EmptyState
                title={emptyMessage ?? t("common.emptyDefault")}
                description={emptyDescription}
                action={emptyAction}
                compact
                className="bw-data-table-card__empty-state"
              />
            ) : null}
          </>
        )}
      </div>

      {showPagination ? (
        <nav
          className="bw-data-table-card__pagination"
          aria-label={t("pagination.navigationLabel")}
        >
          <span className="bw-data-table-card__range">
            {t("pagination.showingRange", {
              start: rangeStart,
              end: rangeEnd,
              total: resolvedTotalItems,
            })}
          </span>

          <div className="bw-data-table-card__pager">
            <Button
              variant="secondary"
              size="xs"
              disabled={safePage <= 1}
              onClick={() => goToPage(safePage - 1)}
            >
              <AppIcon name="chevron-left" size={14} />
              <span>{t("pagination.previous")}</span>
            </Button>

            <span className="bw-data-table-card__page-indicator">
              {t("pagination.pageOf", {
                page: safePage,
                totalPages,
              })}
            </span>

            <Button
              variant="secondary"
              size="xs"
              disabled={safePage >= totalPages}
              onClick={() => goToPage(safePage + 1)}
            >
              <span>{t("pagination.next")}</span>
              <AppIcon name="chevron" size={14} />
            </Button>
          </div>
        </nav>
      ) : null}
    </Card>
  );
}
