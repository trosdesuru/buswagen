"use client";

import { useState } from "react";
import { Button, Card, Input } from "../atoms";
import { DispatchIcon } from "../atoms/DispatchIcon";
import {
  EmployeeAssignmentRow,
  type EmployeeAssignment,
} from "../molecules/EmployeeAssignmentRow";

const EMPLOYEES: readonly EmployeeAssignment[] = [
  {
    rowKey: "fernando-12980",
    id: "12980",
    name: "Fernando Martínez",
    status: "Disponible",
    tone: "success",
    assignedService: "Ruta 67 - Ajuntament de ...",
    serviceDuration: "2h 35m",
    vehicle: "Iveco - Nombre Modelo",
    vehicleId: "5374",
    nextService: "Ruta 90 - Ajuntament de ...",
    nextServiceDuration: "3h 50m",
    monthlyHours: 75,
  },
  {
    rowKey: "unavailable",
    id: "brand / Medium / xs",
    name: "Body / B5 / Regular / xs",
    status: "No Disponible",
    tone: "danger",
    assignedService: "",
    vehicle: "Baja Médica / Vacaciones",
    nextService: "",
    monthlyHours: 0,
    assignDisabled: true,
  },
  {
    rowKey: "warning",
    id: "brand / Medium / xs",
    name: "Body / B5 / Regular / xs",
    status: "Warning",
    tone: "warning",
    assignedService: "",
    vehicle: "",
    nextService: "",
    monthlyHours: 40,
  },
  {
    rowKey: "en-route-first",
    id: "brand / Medium / xs",
    name: "Body / B5 / Regular / xs",
    status: "En ruta",
    tone: "info",
    assignedService: "Body / B5 / Regular / xs",
    vehicle: "Body / B5 / Regular / xs",
    nextService: "Body / B5 / Regular / xs",
    monthlyHours: 78,
  },
  {
    rowKey: "en-route-second",
    id: "brand / Medium / xs",
    name: "Body / B5 / Regular / xs",
    status: "En ruta",
    tone: "info",
    assignedService: "Body / B5 / Regular / xs",
    vehicle: "Body / B5 / Regular / xs",
    nextService: "Body / B5 / Regular / xs",
    monthlyHours: 52,
  },
];

const TABLE_COLUMNS = [
  "Nombre",
  "Status",
  "Servicio Asignado",
  "Vehículo",
  "Siguiente Servicio",
  "Total Horas Mensuales",
];

interface EmployeeAssignmentTableProps {
  readonly onOpenDetails: () => void;
  readonly showDetailsButton: boolean;
}

export function EmployeeAssignmentTable({
  onOpenDetails,
  showDetailsButton,
}: Readonly<EmployeeAssignmentTableProps>) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleEmployees = EMPLOYEES.filter((employee) =>
    `${employee.name} ${employee.id} ${employee.status}`
      .toLocaleLowerCase()
      .includes(normalizedQuery),
  );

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
          <h2>Heading / H4 / Medium / Base</h2>
          <p>brand / Light / 2xs</p>
        </div>
        <div className="bw-dispatch-table-header__actions">
          <div className="bw-dispatch-search">
            <DispatchIcon name="search" className="bw-dispatch-search__icon" />
            <Input
              className="bw-dispatch-search__input"
              label="Buscar conductores"
              aria-label="Buscar conductores"
              placeholder="input"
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
            <span
              className="bw-dispatch-table-header__menu"
              aria-hidden="true"
            >
              <DispatchIcon name="more-horizontal" />
            </span>
          )}
        </div>
      </header>

      <div className="bw-dispatch-table-scroll">
        <table className="bw-dispatch-table">
          <thead>
            <tr>
              {TABLE_COLUMNS.map((column) => (
                <th scope="col" key={column}>
                  <span>{column}</span>
                  <span className="bw-dispatch-sort-icons" aria-hidden="true">
                    <DispatchIcon name="sort-up" />
                    <DispatchIcon name="sort-down" />
                  </span>
                </th>
              ))}
              <th scope="col" className="bw-dispatch-table__actions-heading">
                <span className="bw-dispatch-visually-hidden">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleEmployees.map((employee) => (
              <EmployeeAssignmentRow
                key={employee.rowKey}
                employee={employee}
              />
            ))}
          </tbody>
        </table>
        {visibleEmployees.length === 0 ? (
          <p className="bw-dispatch-table-empty">
            No hay conductores que coincidan con la búsqueda.
          </p>
        ) : null}
      </div>

    </Card>
  );
}
