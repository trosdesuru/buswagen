import { cn } from "@shared/lib/cn";
import { Badge, Button, type BadgeTone } from "../atoms";
import { Avatar } from "../atoms/Avatar";

export interface EmployeeAssignment {
  readonly rowKey: string;
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly tone: BadgeTone;
  readonly assignedService: string;
  readonly serviceDuration?: string;
  readonly vehicle: string;
  readonly vehicleId?: string;
  readonly nextService: string;
  readonly nextServiceDuration?: string;
  readonly monthlyHours: number;
  readonly monthlyHoursLabel: string;
  readonly assignDisabled?: boolean;
}

export interface EmployeeAssignmentRowProps {
  readonly employee: EmployeeAssignment;
  readonly isSelected?: boolean;
  readonly onSelect?: (rowKey: string) => void;
}

export function EmployeeAssignmentRow({
  employee,
  isSelected = false,
  onSelect,
}: Readonly<EmployeeAssignmentRowProps>) {
  function handleSelect(): void {
    onSelect?.(employee.rowKey);
  }

  return (
    <tr
      className={cn(isSelected && "bw-dispatch-service-row--selected")}
      aria-selected={isSelected || undefined}
    >
      <td>
        <div className="bw-dispatch-employee-cell">
          <Avatar kind="employee" />
          <span className="bw-dispatch-cell-copy">
            {onSelect ? (
              <Button variant="ghost" size="xs" onClick={handleSelect}>
                {employee.name}
              </Button>
            ) : (
              <span>{employee.name}</span>
            )}
            <small>{employee.id}</small>
          </span>
        </div>
      </td>
      <td>
        <Badge tone={employee.tone} label={employee.status} />
      </td>
      <td>
        {employee.assignDisabled ? (
          <Button variant="primary" size="xs" disabled>
            Asignar
          </Button>
        ) : (
          <span className="bw-dispatch-cell-copy">
            <span>{employee.assignedService}</span>
            {employee.serviceDuration ? (
              <small>{employee.serviceDuration}</small>
            ) : null}
          </span>
        )}
      </td>
      <td>
        <span className="bw-dispatch-cell-copy">
          <span>{employee.vehicle}</span>
          {employee.vehicleId ? <small>{employee.vehicleId}</small> : null}
        </span>
      </td>
      <td>
        <span className="bw-dispatch-cell-copy">
          <span>{employee.nextService}</span>
          {employee.nextServiceDuration ? (
            <small>{employee.nextServiceDuration}</small>
          ) : null}
        </span>
      </td>
      <td>
        <span className="bw-dispatch-hours-cell">
          <progress
            className="bw-dispatch-hours-progress"
            value={employee.monthlyHours}
            max={100}
            aria-label={`Horas mensuales: ${employee.monthlyHours}%`}
          >
            {employee.monthlyHours}%
          </progress>
          <small>{employee.monthlyHoursLabel}</small>
        </span>
      </td>
      <td>
        <Button
          variant="dots-vertical"
          size="sm"
          onClick={onSelect ? handleSelect : undefined}
          aria-label={`Ver detalles de ${employee.name}`}
        />
      </td>
    </tr>
  );
}
