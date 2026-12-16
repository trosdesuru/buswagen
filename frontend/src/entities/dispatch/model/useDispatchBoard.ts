"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiClientError } from "@shared/api/client";
import { fetchDispatchBoard } from "../api/dispatchApi";
import type { DispatchBoardData, DispatchTenantContext } from "./dispatchTypes";

interface DispatchBoardState {
  readonly board: DispatchBoardData | null;
  readonly isLoading: boolean;
  readonly errorStatus: number | null;
  readonly errorMessage: string | null;
}

export interface UseDispatchBoardOptions {
  readonly serviceDate?: string;
  readonly connectionErrorMessage?: string;
}

export interface UseDispatchBoardResult extends DispatchBoardState {
  readonly reload: (signal?: AbortSignal) => Promise<void>;
  readonly silentReload: (signal?: AbortSignal) => Promise<void>;
}

const DEFAULT_CONNECTION_ERROR =
  "No se pudo cargar la Torre de Control. Verifica que el backend esté activo.";

export function useDispatchBoard(
  tenant: DispatchTenantContext,
  options: UseDispatchBoardOptions = {},
): UseDispatchBoardResult {
  const { serviceDate } = options;
  const connectionErrorMessage =
    options.connectionErrorMessage ?? DEFAULT_CONNECTION_ERROR;

  const [state, setState] = useState<DispatchBoardState>({
    board: null,
    isLoading: true,
    errorStatus: null,
    errorMessage: null,
  });

  const executeLoad = useCallback(
    async (silent: boolean, signal?: AbortSignal) => {
      if (!silent) {
        setState((prev) => ({
          ...prev,
          isLoading: true,
          errorStatus: null,
          errorMessage: null,
        }));
      }

      try {
        const data = await fetchDispatchBoard(tenant, serviceDate, signal);
        setState({
          board: data,
          isLoading: false,
          errorStatus: null,
          errorMessage: null,
        });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (silent) {
          return;
        }
        const isApiError = error instanceof ApiClientError;
        setState({
          board: null,
          isLoading: false,
          errorStatus: isApiError ? error.status : null,
          errorMessage: isApiError ? error.message : connectionErrorMessage,
        });
      }
    },
    [tenant, serviceDate, connectionErrorMessage],
  );

  const loadBoard = useCallback(
    (signal?: AbortSignal) => executeLoad(false, signal),
    [executeLoad],
  );

  const silentReload = useCallback(
    (signal?: AbortSignal) => executeLoad(true, signal),
    [executeLoad],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadBoard(controller.signal);
    return () => controller.abort();
  }, [loadBoard]);

  return {
    ...state,
    reload: loadBoard,
    silentReload,
  };
}
