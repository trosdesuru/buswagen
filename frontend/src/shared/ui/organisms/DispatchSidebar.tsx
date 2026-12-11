import { Badge } from "../atoms";
import { Avatar } from "../atoms/Avatar";
import { NavigationItem } from "../molecules/NavigationItem";

export function DispatchSidebar() {
  return (
    <aside className="bw-dispatch-sidebar" aria-label="Navegación principal">
      <div className="bw-dispatch-sidebar__sections">
        <nav className="bw-dispatch-sidebar__section" aria-label="Menú">
          <h2>Menu</h2>
          <ul>
            <NavigationItem label="Inicio" icon="home" href="/dispatch" />
            <NavigationItem label="Conductores" icon="drivers" />
            <NavigationItem
              label="Servicios"
              icon="services"
              hasChevron
            />
            <NavigationItem label="Flota" icon="fleet" href="/fleet" />
          </ul>
        </nav>

        <nav className="bw-dispatch-sidebar__section" aria-label="Opciones">
          <h2>Opciones</h2>
          <ul>
            <NavigationItem
              label="Opciones Perfil"
              icon="profile"
              hasChevron
            />
            <NavigationItem label="Configuración" icon="settings" />
            <NavigationItem label="Tema" icon="theme" />
          </ul>
        </nav>
      </div>

      <div className="bw-dispatch-sidebar__profile">
        <Avatar kind="employee" />
        <span className="bw-dispatch-sidebar__profile-info">
          <span>Username</span>
          <Badge tone="neutral" label="Staff" />
        </span>
      </div>
    </aside>
  );
}
