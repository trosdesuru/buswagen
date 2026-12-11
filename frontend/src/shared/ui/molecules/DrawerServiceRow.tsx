import { Badge, Button } from "../atoms";
import { Avatar } from "../atoms/Avatar";

export interface DrawerServiceRowProps {
  readonly selected?: boolean;
  readonly status?: string;
}

export function DrawerServiceRow({
  selected = false,
  status,
}: Readonly<DrawerServiceRowProps>) {
  return (
    <div
      className={[
        "bw-dispatch-service-row",
        selected ? "bw-dispatch-service-row--selected" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="bw-dispatch-service-row__vehicle">
        <Avatar kind="vehicle" />
        <span className="bw-dispatch-cell-copy">
          <span>Body / B5 / Regular / xs</span>
          <small>brand / Light / xs</small>
        </span>
      </div>
      <span className="bw-dispatch-cell-copy bw-dispatch-service-row__details">
        <span>Body / B5 / Regular / xs</span>
        <small>brand / Light / xs</small>
      </span>
      {status ? (
        <Badge tone="info" label={status} />
      ) : (
        <Button variant="borderless" size="sm">
          Editar
        </Button>
      )}
    </div>
  );
}
