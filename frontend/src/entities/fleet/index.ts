export {
  FleetApiError,
  createDriverRequest,
  createVehicleRequest,
  fetchFleetOverview,
} from "./api/fleetApi";

export {
  driverItemSchema,
  fleetActorRoleSchema,
  fleetOverviewSchema,
  vehicleItemSchema,
} from "./model/fleetSchemas";

export {
  DRIVER_STATUS_META,
  DRIVER_STATUS_OPTIONS,
  VEHICLE_STATUS_META,
  VEHICLE_STATUS_OPTIONS,
  canWriteFleet,
  isDriverStatus,
  isVehicleStatus,
} from "./model/fleetTypes";
export type {
  DriverCreatePayload,
  DriverItem,
  DriverStatus,
  FleetActorRole,
  FleetOverviewData,
  FleetTenantContext,
  StatusVisualMeta,
  VehicleCreatePayload,
  VehicleItem,
  VehicleStatus,
} from "./model/fleetTypes";

export { useFleetOverview } from "./model/useFleetOverview";
export type {
  UseFleetOverviewOptions,
  UseFleetOverviewResult,
} from "./model/useFleetOverview";
