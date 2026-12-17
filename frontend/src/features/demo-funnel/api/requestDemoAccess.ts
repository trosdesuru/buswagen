import { apiRequest } from "@shared/api/client";
import {
  demoAccessSessionSchema,
  type DemoAccessSession,
  type DemoLeadFormValues,
  type FleetSizeBracket,
  type OperationalPainPoint,
} from "../model/demoLeads";

interface DemoLeadApiRequest {
  readonly full_name: string;
  readonly company_name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly fleet_size: FleetSizeBracket;
  readonly primary_pain: OperationalPainPoint;
}

export function requestDemoAccess(
  values: DemoLeadFormValues,
  fleetSize: FleetSizeBracket,
  primaryPain: OperationalPainPoint,
): Promise<DemoAccessSession> {
  const cleanedPhone = values.phone.trim();

  const requestBody: DemoLeadApiRequest = {
    full_name: values.fullName.trim(),
    company_name: values.companyName.trim(),
    email: values.email.trim().toLowerCase(),
    phone: cleanedPhone.length > 0 ? cleanedPhone : null,
    fleet_size: fleetSize,
    primary_pain: primaryPain,
  };

  return apiRequest<DemoAccessSession>("/api/v1/leads/demo-access", {
    method: "POST",
    body: requestBody,
    schema: demoAccessSessionSchema,
    fallbackErrorMessage: "No se pudo activar el entorno demo.",
  });
}
