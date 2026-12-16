import type { TenantContextHeaders } from "@shared/api/client";

export type TimesheetActorRole =
  | "traffic_manager"
  | "inspector"
  | "sub_inspector"
  | "hr_finance"
  | "driver"
  | "admin";

export interface TimesheetTenantContext extends TenantContextHeaders {
  readonly orgSlug: string;
  readonly role: TimesheetActorRole;
}

export type TimesheetStatus = "draft" | "validated";

export type TimesheetStatusTone = "warning" | "success";

export interface TimesheetStatusVisualMeta {
  readonly label: string;
  readonly tone: TimesheetStatusTone;
}

export interface DriverTimesheetEntryItem {
  readonly id: string;
  readonly organization_id: string;
  readonly expedition_id: string;
  readonly driver_id: string;
  readonly service_date: string;
  readonly service_code: string;
  readonly line_code: string;
  readonly line_name: string;
  readonly driver_code: string;
  readonly driver_name: string;
  readonly vehicle_code: string | null;
  readonly planned_start: string;
  readonly planned_end: string;
  readonly planned_minutes: number;
  readonly actual_start: string;
  readonly actual_end: string;
  readonly actual_minutes: number;
  readonly overtime_minutes: number;
  readonly night_minutes: number;
  readonly allowance_count: number;
  readonly status: TimesheetStatus;
  readonly notes: string | null;
  readonly validated_by_role: string | null;
  readonly validated_at: string | null;
  readonly version: number;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface UnrecordedExpeditionLineSummary {
  readonly id: string;
  readonly line_code: string;
  readonly name: string;
  readonly origin: string;
  readonly destination: string;
  readonly default_depot: string;
}

export interface UnrecordedExpeditionVehicleSummary {
  readonly id: string;
  readonly fleet_code: string;
  readonly plate_number: string;
  readonly model_name: string;
}

export interface UnrecordedExpeditionDriverSummary {
  readonly id: string;
  readonly employee_code: string;
  readonly full_name: string;
}

export interface UnrecordedExpeditionItem {
  readonly id: string;
  readonly service_date: string;
  readonly service_code: string;
  readonly planned_start: string;
  readonly planned_end: string;
  readonly duration_minutes: number;
  readonly status: string;
  readonly notes: string | null;
  readonly line: UnrecordedExpeditionLineSummary;
  readonly vehicle: UnrecordedExpeditionVehicleSummary | null;
  readonly driver: UnrecordedExpeditionDriverSummary | null;
}

export interface TimesheetsOverviewData {
  readonly organization_slug: string;
  readonly organization_name: string;
  readonly active_role: TimesheetActorRole;
  readonly service_date: string;
  readonly entries_count: number;
  readonly validated_count: number;
  readonly pending_expeditions_count: number;
  readonly total_overtime_minutes: number;
  readonly total_night_minutes: number;
  readonly total_allowances: number;
  readonly entries: readonly DriverTimesheetEntryItem[];
  readonly unrecorded_expeditions: readonly UnrecordedExpeditionItem[];
}

export interface TimesheetUpsertPayload {
  readonly expedition_id: string;
  readonly actual_start: string;
  readonly actual_end: string;
  readonly night_minutes?: number | null;
  readonly allowance_count: number;
  readonly notes?: string | null;
  readonly validate_immediately?: boolean;
  readonly expected_version?: number | null;
}

export interface TimesheetValidatePayload {
  readonly notes?: string | null;
  readonly expected_version?: number | null;
}

export const TIMESHEET_STATUS_META: Record<
  TimesheetStatus,
  TimesheetStatusVisualMeta
> = {
  draft: { label: "Borrador", tone: "warning" },
  validated: { label: "Validado RRHH", tone: "success" },
};

const TIMESHEET_VALIDATE_ROLES = new Set<TimesheetActorRole>([
  "admin",
  "sub_inspector",
  "hr_finance",
]);

export function canValidateTimesheets(role: TimesheetActorRole): boolean {
  return TIMESHEET_VALIDATE_ROLES.has(role);
}
