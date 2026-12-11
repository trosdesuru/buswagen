const DRAWER_TABS = ["Operativa", "Inspección", "RRHH", "Calendario"];

export function DrawerNavigation() {
  return (
    <nav
      className="bw-dispatch-drawer-tabs"
      aria-label="Secciones de información"
    >
      {DRAWER_TABS.map((tab, index) => (
        <span
          key={tab}
          className={
            index === 0
              ? "bw-dispatch-drawer-tabs__tab bw-dispatch-drawer-tabs__tab--active"
              : "bw-dispatch-drawer-tabs__tab"
          }
          aria-current={index === 0 ? "page" : undefined}
        >
          {tab}
        </span>
      ))}
    </nav>
  );
}
