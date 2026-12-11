import { Badge, Button, Card, type BadgeTone } from "../atoms";
import { Avatar } from "../atoms/Avatar";
import { DispatchIcon } from "../atoms/DispatchIcon";
import { DrawerNavigation } from "../molecules/DrawerNavigation";
import {
  DrawerServiceRow,
  type DrawerServiceItem,
} from "../molecules/DrawerServiceRow";

export interface EmployeeDetailsSummary {
  readonly fullName: string;
  readonly employeeCode: string;
  readonly statusLabel: string;
  readonly statusTone: BadgeTone;
  readonly activeServices: readonly DrawerServiceItem[];
  readonly upcomingServices: readonly DrawerServiceItem[];
}

const DEFAULT_EMPLOYEE_DETAILS: EmployeeDetailsSummary = {
  fullName: "Fernando Martínez",
  employeeCode: "COND-001",
  statusLabel: "Disponible",
  statusTone: "success",
  activeServices: [
    {
      id: "srv-l04-morning",
      vehicleLabel: "Iveco Crossway",
      vehicleMeta: "BUS-101 · 4821-KLM",
      serviceLabel: "L-04 Zona Franca – Estación Norte",
      serviceSchedule: "06:30 – 09:05 · 2h 35m",
      statusLabel: "En ruta",
      statusTone: "info",
      selected: true,
    },
  ],
  upcomingServices: [
    {
      id: "srv-l09-midday",
      vehicleLabel: "Mercedes-Benz Intouro",
      vehicleMeta: "BUS-104 · 7390-MNR",
      serviceLabel: "L-09 Circular Centro",
      serviceSchedule: "10:15 – 14:05 · 3h 50m",
    },
    {
      id: "srv-l12-afternoon",
      vehicleLabel: "Volvo 8900 LE",
      vehicleMeta: "BUS-106 · 9124-PRT",
      serviceLabel: "L-12 Lanzadera Campus",
      serviceSchedule: "15:30 – 18:00 · 2h 30m",
    },
  ],
};

export interface EmployeeDetailsDrawerProps {
  readonly employee?: EmployeeDetailsSummary;
  readonly onClose: () => void;
  readonly onEditService?: (serviceId: string) => void;
}

export function EmployeeDetailsDrawer({
  employee = DEFAULT_EMPLOYEE_DETAILS,
  onClose,
  onEditService,
}: Readonly<EmployeeDetailsDrawerProps>) {
  return (
    <Card
      as="aside"
      variant="elevated"
      padding="none"
      className="bw-dispatch-drawer"
      aria-label={`Detalles de ${employee.fullName}`}
    >
      <header className="bw-dispatch-drawer__header">
        <Avatar kind="employee" size="lg" />
        <div className="bw-dispatch-drawer__heading">
          <h2>{employee.fullName}</h2>
          <div className="bw-dispatch-drawer__subheading">
            <span>{employee.employeeCode}</span>
            <Badge tone={employee.statusTone} label={employee.statusLabel} />
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="bw-dispatch-drawer__close"
          onClick={onClose}
          aria-label="Cerrar detalles"
        >
          <DispatchIcon name="close" />
        </Button>
      </header>

      <DrawerNavigation />

      <section
        className="bw-dispatch-drawer__module"
        aria-label="Servicios activos"
      >
        <h3>Servicios activos</h3>
        {employee.activeServices.length > 0 ? (
          employee.activeServices.map((service) => (
            <DrawerServiceRow
              key={service.id}
              service={service}
              onEdit={onEditService}
            />
          ))
        ) : (
          <p className="bw-dispatch-table-empty">
            Sin servicios activos en este turno.
          </p>
        )}
      </section>

      <section
        className="bw-dispatch-drawer__module"
        aria-label="Próximos servicios"
      >
        <h3>Próximos servicios</h3>
        {employee.upcomingServices.length > 0 ? (
          employee.upcomingServices.map((service) => (
            <DrawerServiceRow
              key={service.id}
              service={service}
              onEdit={onEditService}
            />
          ))
        ) : (
          <p className="bw-dispatch-table-empty">
            Sin próximos servicios programados.
          </p>
        )}
      </section>
    </Card>
  );
}
