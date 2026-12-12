"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiClientError } from "@shared/api/client";
import { fetchLineTemplates, fetchRegularLines } from "../api/dispatchApi";
import type {
  DispatchTenantContext,
  LineScheduleTemplateItem,
  RegularLineItem,
} from "./dispatchTypes";

interface LinesLoadState {
  readonly lines: readonly RegularLineItem[];
  readonly isLoadingLines: boolean;
  readonly errorStatus: number | null;
  readonly errorMessage: string | null;
}

interface TemplatesLoadState {
  readonly templates: readonly LineScheduleTemplateItem[];
  readonly isLoadingTemplates: boolean;
  readonly templatesError: string | null;
}

export interface UseRegularLinesResult {
  readonly lines: readonly RegularLineItem[];
  readonly isLoadingLines: boolean;
  readonly errorStatus: number | null;
  readonly errorMessage: string | null;
  readonly selectedLineId: string | null;
  readonly selectedLine: RegularLineItem | null;
  readonly templates: readonly LineScheduleTemplateItem[];
  readonly isLoadingTemplates: boolean;
  readonly templatesError: string | null;
  readonly selectLine: (lineId: string) => void;
  readonly reloadLines: (signal?: AbortSignal) => Promise<void>;
  readonly reloadTemplates: (signal?: AbortSignal) => Promise<void>;
  readonly appendLine: (created: RegularLineItem) => void;
  readonly appendTemplate: (created: LineScheduleTemplateItem) => void;
}

const DEFAULT_LINES_ERROR =
  "No se pudo conectar con el catálogo de líneas. Verifica que el backend esté activo.";
const DEFAULT_TEMPLATES_ERROR =
  "No se pudieron cargar las plantillas horarias de la línea seleccionada.";

function sortTemplates(
  items: readonly LineScheduleTemplateItem[],
): LineScheduleTemplateItem[] {
  return [...items].sort((a, b) => {
    const byTime = a.departure_time.localeCompare(b.departure_time);
    return byTime !== 0 ? byTime : a.service_code.localeCompare(b.service_code);
  });
}

export function useRegularLines(
  tenant: DispatchTenantContext,
): UseRegularLinesResult {
  const [linesState, setLinesState] = useState<LinesLoadState>({
    lines: [],
    isLoadingLines: true,
    errorStatus: null,
    errorMessage: null,
  });

  const [requestedLineId, setRequestedLineId] = useState<string | null>(null);

  const [templatesState, setTemplatesState] = useState<TemplatesLoadState>({
    templates: [],
    isLoadingTemplates: false,
    templatesError: null,
  });

  const loadLines = useCallback(
    async (signal?: AbortSignal) => {
      setLinesState((prev) => ({
        ...prev,
        isLoadingLines: true,
        errorStatus: null,
        errorMessage: null,
      }));

      try {
        const data = await fetchRegularLines(tenant, false, signal);
        setLinesState({
          lines: data,
          isLoadingLines: false,
          errorStatus: null,
          errorMessage: null,
        });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const isApiError = error instanceof ApiClientError;
        setLinesState({
          lines: [],
          isLoadingLines: false,
          errorStatus: isApiError ? error.status : null,
          errorMessage: isApiError ? error.message : DEFAULT_LINES_ERROR,
        });
      }
    },
    [tenant],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadLines(controller.signal);
    return () => controller.abort();
  }, [loadLines]);

  const selectedLine =
    linesState.lines.find((line) => line.id === requestedLineId) ??
    linesState.lines[0] ??
    null;
  const selectedLineId = selectedLine?.id ?? null;

  const loadTemplates = useCallback(
    async (signal?: AbortSignal) => {
      if (!selectedLineId) {
        setTemplatesState({
          templates: [],
          isLoadingTemplates: false,
          templatesError: null,
        });
        return;
      }

      setTemplatesState((prev) => ({
        ...prev,
        isLoadingTemplates: true,
        templatesError: null,
      }));

      try {
        const data = await fetchLineTemplates(
          tenant,
          selectedLineId,
          false,
          signal,
        );
        setTemplatesState({
          templates: sortTemplates(data),
          isLoadingTemplates: false,
          templatesError: null,
        });
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const isApiError = error instanceof ApiClientError;
        setTemplatesState({
          templates: [],
          isLoadingTemplates: false,
          templatesError: isApiError ? error.message : DEFAULT_TEMPLATES_ERROR,
        });
      }
    },
    [tenant, selectedLineId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadTemplates(controller.signal);
    return () => controller.abort();
  }, [loadTemplates]);

  const appendLine = useCallback((created: RegularLineItem) => {
    setLinesState((prev) => ({
      ...prev,
      lines: [...prev.lines, created].sort((a, b) =>
        a.line_code.localeCompare(b.line_code),
      ),
    }));
    setRequestedLineId(created.id);
  }, []);

  const appendTemplate = useCallback(
    (created: LineScheduleTemplateItem) => {
      if (created.line_id !== selectedLineId) {
        return;
      }
      setTemplatesState((prev) => ({
        ...prev,
        templates: sortTemplates([...prev.templates, created]),
      }));
    },
    [selectedLineId],
  );

  return {
    ...linesState,
    selectedLineId,
    selectedLine,
    ...templatesState,
    selectLine: setRequestedLineId,
    reloadLines: loadLines,
    reloadTemplates: loadTemplates,
    appendLine,
    appendTemplate,
  };
}
