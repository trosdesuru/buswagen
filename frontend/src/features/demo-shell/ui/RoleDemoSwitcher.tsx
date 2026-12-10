"use client";

import { Select } from "@shared/ui/atoms";
import { useDemoSession } from "../model/DemoSessionContext";
import { ROLE_SELECT_OPTIONS, isOperationalRole } from "../model/roleConfig";

export function RoleDemoSwitcher() {
  const { activeRole, setActiveRole } = useDemoSession();

  return (
    <div className="bw-role-switcher">
      <div className="bw-role-switcher__select-wrap">
        <Select
          label="Perfil activo"
          controlSize="sm"
          fullWidth={false}
          options={ROLE_SELECT_OPTIONS}
          value={activeRole}
          onChange={(event) => {
            const nextRole = event.target.value;
            if (isOperationalRole(nextRole)) {
              setActiveRole(nextRole);
            }
          }}
        />
      </div>
    </div>
  );
}
