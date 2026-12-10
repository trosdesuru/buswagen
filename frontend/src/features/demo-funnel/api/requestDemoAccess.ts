import type {
  DemoAccessSession,
  DemoLeadFormValues,
  FleetSizeBracket,
  OperationalPainPoint,
} from "../model/demoLeads";

interface DemoLeadApiRequest {
  readonly full_name: string;
  readonly company_name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly fleet_size: FleetSizeBracket;
  readonly primary_pain: OperationalPainPoint;
}

function extractApiErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === "object" && payload !== null && "detail" in payload) {
    const detail = (payload as { readonly detail: unknown }).detail;
    if (typeof detail === "string" && detail.trim().length > 0) {
      return detail;
    }
  }
  return `No se pudo activar el entorno demo (HTTP ${status}).`;
}

export async function requestDemoAccess(
  values: DemoLeadFormValues,
  fleetSize: FleetSizeBracket,
  primaryPain: OperationalPainPoint,
): Promise<DemoAccessSession> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
  const cleanedPhone = values.phone.trim();

  const requestBody: DemoLeadApiRequest = {
    full_name: values.fullName.trim(),
    company_name: values.companyName.trim(),
    email: values.email.trim().toLowerCase(),
    phone: cleanedPhone.length > 0 ? cleanedPhone : null,
    fleet_size: fleetSize,
    primary_pain: primaryPain,
  };

  const response = await fetch(`${apiUrl}/api/v1/leads/demo-access`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(extractApiErrorMessage(data, response.status));
  }

  return data as DemoAccessSession;
}
