import { Badge, Button, Card } from "../atoms";
import { Avatar } from "../atoms/Avatar";
import { DispatchIcon } from "../atoms/DispatchIcon";
import { DrawerNavigation } from "../molecules/DrawerNavigation";
import { DrawerServiceRow } from "../molecules/DrawerServiceRow";

interface EmployeeDetailsDrawerProps {
  readonly onClose: () => void;
}

export function EmployeeDetailsDrawer({
  onClose,
}: Readonly<EmployeeDetailsDrawerProps>) {
  return (
    <Card
      as="aside"
      variant="elevated"
      padding="none"
      className="bw-dispatch-drawer"
      aria-label="Detalles del conductor seleccionado"
    >
      <header className="bw-dispatch-drawer__header">
        <Avatar kind="employee" size="lg" />
        <div className="bw-dispatch-drawer__heading">
          <h2>Header Heading</h2>
          <div className="bw-dispatch-drawer__subheading">
            <span>Sub-Heading</span>
            <Badge tone="success" label="Label" />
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

      <section className="bw-dispatch-drawer__module" aria-label="Servicios en ruta">
        <h3>Label</h3>
        <DrawerServiceRow selected status="En ruta" />
        <DrawerServiceRow />
        <DrawerServiceRow />
      </section>

      <section className="bw-dispatch-drawer__module" aria-label="Otros servicios">
        <h3>Label</h3>
        <DrawerServiceRow />
        <DrawerServiceRow />
        <DrawerServiceRow />
      </section>
    </Card>
  );
}
