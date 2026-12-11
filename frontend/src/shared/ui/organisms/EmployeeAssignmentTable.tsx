"use client";

import { useMemo, useState } from "react";
import { Button, Card, Input, Skeleton } from "../atoms";
import { DispatchIcon } from "../atoms/DispatchIcon";
import {
  EmployeeAssignmentRow,
  type EmployeeAssignment,
} from "../molecules/EmployeeAssignmentRow";

type SortColumnKey = "name" | "status" | "monthlyHours";
type SortDirection = "asc" | "desc";

interface TableColumnConfig {
  readonly label: string;
  readonly sortKey?: SortColumnKey;
}

const TABLE_COLUMNS: readonly TableColumnConfig[] = [
  { label: "Nombre", sortKey: "name" },
  { label: "Estado", sortKey: "status" },
  { label: "Servicio Asignado" },
  { label: "Vehículo" },
  { label: "Siguiente Servicio" },
  { label: "Total Horas Mensuales", sortKey: "monthlyHours" },
];

function compareEmployees(
  a: EmployeeAssignment,
  b: EmployeeAssignment,
  key: SortColumnKey,
  direction: SortDirection,
): number {
  const factor = direction === "asc" ? 1 : -1;
  if (key === "monthlyHours") {
    return (a.monthlyHours - b.monthlyHours) * factor;
  }
  return a[key].localeCompare(b[key], "es") * factor;
}

function getAriaSort(
  columnKey: SortColumnKey | undefined,
  activeKey: SortColumnKey,
  direction: SortDirection,
): "ascending" | "descending" | "none" | undefined {
  if (!columnKey) {
    return undefined;
  }
  if (columnKey !== activeKey) {
    return "none";
  }
  return direction === "asc" ? "ascending" : "descending";
}

export interface EmployeeAssignmentTableProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly employees: readonly EmployeeAssignment[];
  readonly isLoading?: boolean;
  readonly selectedDriverId?: string | null;
  readonly showDetailsButton: boolean;
  readonly onSelectEmployee: (rowKey: string) => void;
  readonly onOpenDetails: () => void;
}

export function EmployeeAssignmentTable({
  title = "Plantilla operativa",
  subtitle = "Sincronizado con maestros de flota",
  employees,
  isLoading = false,
  selectedDriverId = null,
  showDetailsButton,
  onSelectEmployee,
  onOpenDetails,
}: Readonly<EmployeeAssignmentTableProps>) {
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortColumnKey>("name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  function handleSort(columnKey: SortColumnKey): void {
    if (sortKey === columnKey) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(columnKey);
    setSortDirection("asc");
  }

  const visibleEmployees = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = normalizedQuery
      ? employees.filter((employee) =>
          `${employee.name} ${employee.id} ${employee.status}`
            .toLocaleLowerCase()
            .includes(normalizedQuery),
        )
      : employees;

    return [...filtered].sort((a, b) =>
      compareEmployees(a, b, sortKey, sortDirection),
    );
  }, [employees, query, sortKey, sortDirection]);

  return (
    <Card
      as="section"
      variant="default"
      padding="none"
      className="bw-dispatch-table-card"
      aria-label="Asignaciones de conductores"
    >
      <header className="bw-dispatch-table-header">
        <div className="bw-dispatch-table-header__title">
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <div className="bw-dispatch-table-header__actions">
          <div className="bw-dispatch-search">
            <DispatchIcon name="search" className="bw-dispatch-search__icon" />
            <Input
              className="bw-dispatch-search__input"
              label="Buscar conductores"
              aria-label="Buscar conductores"
              placeholder="Buscar conductor o código..."
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {showDetailsButton ? (
            <Button variant="secondary" size="sm" onClick={onOpenDetails}>
              Ver detalles
            </Button>
          ) : (
            <span className="bw-dispatch-table-header__menu" aria-hidden="true">
              <DispatchIcon name="more-horizontal" />
            </span>
          )}
        </div>
      </header>

      <div className="bw-dispatch-table-scroll">
        {isLoading ? (
          <div className="bw-dispatch-table-empty">
            <Skeleton height="2.75rem" />
          </div>
        ) : (
          <>
            <table className="bw-dispatch-table">
              <thead>
                <tr>
                  {TABLE_COLUMNS.map((column) => (
                    <th
                      scope="col"
                      key={column.label}
                      aria-sort={getAriaSort(
                        column.sortKey,
                        sortKey,
                        sortDirection,
                      )}
                    >
                      {column.sortKey ? (
                        <Button
                          variant="borderless"
                          size="xs"
                          onClick={() => handleSort(column.sortKey!)}
                        >
                          <span>{column.label}</span>
                          <span
                            className="bw-dispatch-sort-icons"
                            aria-hidden="true"
                          >
                            <DispatchIcon name="sort-up" />
                            <DispatchIcon name="sort-down" />
                          </span>
                        </Button>
                      ) : (
                        <span>{column.label}</span>
                      )}
                    </th>
                  ))}
                  <th
                    scope="col"
                    className="bw-dispatch-table__actions-heading"
                  >
                    <span className="bw-dispatch-visually-hidden">
                      Acciones
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleEmployees.map((employee) => (
                  <EmployeeAssignmentRow
                    key={employee.rowKey}
                    employee={employee}
                    isSelected={employee.rowKey === selectedDriverId}
                    onSelect={onSelectEmployee}
                  />
                ))}
              </tbody>
            </table>

            {visibleEmployees.length === 0 ? (
              <p className="bw-dispatch-table-empty">
                No hay conductores que coincidan con la búsqueda.
              </p>
            ) : null}
          </>
        )}
      </div>
    </Card>
  );
}
