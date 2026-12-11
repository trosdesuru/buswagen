import { cn } from "@shared/lib/cn";
import { Badge, Button, type BadgeTone } from "../atoms";
import { Avatar } from "../atoms/Avatar";

export interface DrawerServiceItem {
  readonly id: string;
  readonly vehicleLabel: string;
  readonly vehicleMeta: string;
  readonly serviceLabel: string;
  readonly serviceSchedule: string;
  readonly statusLabel?: string;
  readonly statusTone?: BadgeTone;
  readonly selected?: boolean;
}

export interface DrawerServiceRowProps {
  readonly service: DrawerServiceItem;
  readonly onEdit?: (serviceId: string) => void;
}

export function DrawerServiceRow({
  service,
  onEdit,
}: Readonly<DrawerServiceRowProps>) {
  return (
    <div
      className={cn(
        "bw-dispatch-service-row",
        service.selected && "bw-dispatch-service-row--selected",
      )}
    >
      <div className="bw-dispatch-service-row__vehicle">
        <Avatar kind="vehicle" />
        <span className="bw-dispatch-cell-copy">
          <span>{service.vehicleLabel}</span>
          <small>{service.vehicleMeta}</small>
        </span>
      </div>

      <span className="bw-dispatch-cell-copy bw-dispatch-service-row__details">
        <span>{service.serviceLabel}</span>
        <small>{service.serviceSchedule}</small>
      </span>

      {service.statusLabel ? (
        <Badge
          tone={service.statusTone ?? "info"}
          label={service.statusLabel}
        />
      ) : (
        <Button
          variant="borderless"
          size="sm"
          onClick={onEdit ? () => onEdit(service.id) : undefined}
        >
          Editar
        </Button>
      )}
    </div>
  );
}
