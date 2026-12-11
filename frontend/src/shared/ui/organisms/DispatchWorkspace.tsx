"use client";

import { useState } from "react";
import { DispatchBrandHeader } from "../molecules/DispatchBrandHeader";
import { DispatchSidebar } from "./DispatchSidebar";
import { EmployeeAssignmentTable } from "./EmployeeAssignmentTable";
import { EmployeeDetailsDrawer } from "./EmployeeDetailsDrawer";
import "./dispatch-workspace.css";

export function DispatchWorkspace() {
  const [drawerOpen, setDrawerOpen] = useState(true);

  return (
    <div className="bw-dispatch-page">
      <DispatchBrandHeader />
      <div className="bw-dispatch-body">
        <DispatchSidebar />
        <main className="bw-dispatch-main">
          <EmployeeAssignmentTable
            onOpenDetails={() => setDrawerOpen(true)}
            showDetailsButton={!drawerOpen}
          />
        </main>
        {drawerOpen ? (
          <EmployeeDetailsDrawer onClose={() => setDrawerOpen(false)} />
        ) : null}
      </div>
    </div>
  );
}
