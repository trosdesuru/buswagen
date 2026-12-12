"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiClientError } from "@shared/api/client";
import { fetchFleetOverview } from "../api/fleetApi";
import type {
  DriverItem,
  FleetOverviewData,
  FleetTenantContext,
  VehicleItem,
} from "./fleetTypes";

interface FleetOverviewState {
  readonly overview: FleetOverviewData | null;
  readonly isLoading: boolean;
  readonly errorStatus: number | null;
  readonly errorMessage: string | null;
}

export interface UseFleetOverviewOptions {
  readonly connectionErrorMessage?: string;
}

export interface UseFleetOverviewResult extends FleetOverviewState {
  readonly reload: (signal?: AbortSignal) => Promise<void>;
  readonly appendVehicle: (created: VehicleItem) => void;
  readonly appendDriver: (created: DriverItem) => void;
}

const DEFAULT_CONNECTION_ERROR =
  "No se pudo conectar con el servidor de flota. Verifica que el backend esté activo.";

export function useFleetOverview(
  tenant: FleetTenantContext,
  options: UseFleetOverviewOptions = {},
): UseFleetOverviewResult {
  const connectionErrorMessage =
    options.connectionErrorMessage ?? DEFAULT_CONNECTION_ERROR;

  const [state, setState] = useState<FleetOverviewState>({
    overview: null,
    isLoading: true,
    errorStatus: null,
    errorMessage: null,
  });

  const loadOverview = useCallback(
    async (signal?: AbortSignal) => {
      setState((prev) => ({
        ...prev,
        isLoading: true,
        errorStatus: null,
        errorMessage: null,
      }));

      try {
        const data = await fetchFleetOverview(tenant, signal);
        setState({
          overview: data,
          isLoading: false,
          errorStatus: null,
          errorMessage: null,
        });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const isApiError = error instanceof ApiClientError;
        setState({
          overview: null,
          isLoading: false,
          errorStatus: isApiError ? error.status : null,
          errorMessage: isApiError ? error.message : connectionErrorMessage,
        });
      }
    },
    [tenant, connectionErrorMessage],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview]);

  const appendVehicle = useCallback((created: VehicleItem) => {
    setState((prev) => {
      if (!prev.overview) {
        return prev;
      }
      const nextVehicles = [...prev.overview.vehicles, created].sort((a, b) =>
        a.fleet_code.localeCompare(b.fleet_code),
      );
      return {
        ...prev,
        overview: { ...prev.overview, vehicles: nextVehicles },
      };
    });
  }, []);

  const appendDriver = useCallback((created: DriverItem) => {
    setState((prev) => {
      if (!prev.overview) {
        return prev;
      }
      const nextDrivers = [...prev.overview.drivers, created].sort((a, b) =>
        a.employee_code.localeCompare(b.employee_code),
      );
      return {
        ...prev,
        overview: { ...prev.overview, drivers: nextDrivers },
      };
    });
  }, []);

  return {
    ...state,
    reload: loadOverview,
    appendVehicle,
    appendDriver,
  };
}
