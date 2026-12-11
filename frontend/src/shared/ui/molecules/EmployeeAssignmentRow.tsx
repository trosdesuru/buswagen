import { Badge, Button } from "../atoms";
import { Avatar } from "../atoms/Avatar";
import type { BadgeTone } from "../atoms/Badge";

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
  readonly assignDisabled?: boolean;
}

interface EmployeeAssignmentRowProps {
  readonly employee: EmployeeAssignment;
}

export function EmployeeAssignmentRow({
  employee,
}: Readonly<EmployeeAssignmentRowProps>) {
  return (
    <tr>
      <td>
        <div className="bw-dispatch-employee-cell">
          <Avatar kind="employee" />
          <span className="bw-dispatch-cell-copy">
            <span>{employee.name}</span>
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
          <small>brand / Medium / xs</small>
        </span>
      </td>
      <td>
        <Button
          variant="dots-vertical"
          size="sm"
          aria-label={`Más opciones para ${employee.name}`}
        />
      </td>
    </tr>
  );
}
