import type {
  DriverStatus,
  VehicleStatus,
} from "@entities/fleet/model/fleetTypes";

export interface VehicleFormValues {
  readonly fleetCode: string;
  readonly plateNumber: string;
  readonly modelName: string;
  readonly capacity: string;
  readonly depotName: string;
  readonly status: VehicleStatus;
}

export type VehicleFormErrors = Partial<
  Record<keyof VehicleFormValues, string>
>;

export const INITIAL_VEHICLE_FORM: VehicleFormValues = {
  fleetCode: "",
  plateNumber: "",
  modelName: "",
  capacity: "55",
  depotName: "Cochera Zona Franca",
  status: "active",
};

export function validateVehicleForm(
  values: VehicleFormValues,
): VehicleFormErrors {
  const errors: VehicleFormErrors = {};

  if (values.fleetCode.trim().length < 2) {
    errors.fleetCode = "Código interno obligatorio (ej. BUS-107).";
  }

  if (values.plateNumber.trim().length < 4) {
    errors.plateNumber = "Introduce una matrícula válida (ej. 5540-MNP).";
  }

  if (values.modelName.trim().length < 2) {
    errors.modelName = "Indica marca y modelo del autocar.";
  }

  const parsedCapacity = Number.parseInt(values.capacity, 10);
  if (
    Number.isNaN(parsedCapacity) ||
    parsedCapacity < 8 ||
    parsedCapacity > 120
  ) {
    errors.capacity = "Capacidad válida entre 8 y 120 plazas.";
  }

  if (values.depotName.trim().length < 2) {
    errors.depotName = "Indica la cochera base asignada.";
  }

  return errors;
}

export interface DriverFormValues {
  readonly employeeCode: string;
  readonly fullName: string;
  readonly licenseNumber: string;
  readonly phone: string;
  readonly status: DriverStatus;
}

export type DriverFormErrors = Partial<Record<keyof DriverFormValues, string>>;

export const INITIAL_DRIVER_FORM: DriverFormValues = {
  employeeCode: "",
  fullName: "",
  licenseNumber: "",
  phone: "",
  status: "available",
};

export function validateDriverForm(values: DriverFormValues): DriverFormErrors {
  const errors: DriverFormErrors = {};

  if (values.employeeCode.trim().length < 2) {
    errors.employeeCode = "Código de empleado obligatorio (ej. COND-007).";
  }

  if (values.fullName.trim().length < 2) {
    errors.fullName = "Introduce nombre y apellidos del conductor.";
  }

  if (values.licenseNumber.trim().length < 4) {
    errors.licenseNumber = "Indica permiso D / CAP válido.";
  }

  return errors;
}
