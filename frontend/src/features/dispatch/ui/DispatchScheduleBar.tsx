"use client";

import { useState } from "react";
import {
  DispatchApiError,
  generateDailyExpeditionsRequest,
} from "@entities/dispatch/api/dispatchApi";
import type { DispatchTenantContext } from "@entities/dispatch/model/dispatchTypes";
import { cn } from "@shared/lib/cn";
import { AppIcon, Badge, Button, Card, Input } from "@shared/ui/atoms";

type FeedbackTone = "success" | "info" | "danger";

interface GenerationFeedback {
  readonly serviceDate: string;
  readonly tone: FeedbackTone;
  readonly message: string;
}

const DATE_LABEL_FORMATTER = new Intl.DateTimeFormat("es-ES", {
  weekday: "long",
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function shiftIsoDate(isoDate: string, deltaDays: number): string | null {
  const [yearRaw, monthRaw, dayRaw] = isoDate.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return null;
  }

  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  if (Number.isNaN(shifted.getTime())) {
    return null;
  }

  return shifted.toISOString().slice(0, 10);
}

function formatServiceDateLabel(isoDate: string): string {
  if (!isoDate) {
    return "Cargando jornada...";
  }
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  const formatted = DATE_LABEL_FORMATTER.format(parsed);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export interface DispatchScheduleBarProps {
  readonly tenant: DispatchTenantContext;
  readonly serviceDate: string;
  readonly isCustomDate: boolean;
  readonly isLoading: boolean;
  readonly canPlan: boolean;
  readonly onServiceDateChange: (nextDate: string | undefined) => void;
  readonly onExpeditionsGenerated: () => void;
}

export function DispatchScheduleBar({
  tenant,
  serviceDate,
  isCustomDate,
  isLoading,
  canPlan,
  onServiceDateChange,
  onExpeditionsGenerated,
}: Readonly<DispatchScheduleBarProps>) {
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<GenerationFeedback | null>(null);

  const activeFeedback =
    feedback !== null && feedback.serviceDate === serviceDate ? feedback : null;

  function handleStepDate(deltaDays: number): void {
    if (!serviceDate) {
      return;
    }
    const nextDate = shiftIsoDate(serviceDate, deltaDays);
    if (nextDate) {
      onServiceDateChange(nextDate);
    }
  }

  function handleDateInputChange(nextValue: string): void {
    onServiceDateChange(nextValue ? nextValue : undefined);
  }

  async function handleGenerateExpeditions(): Promise<void> {
    if (!serviceDate) {
      return;
    }

    setIsGenerating(true);
    setFeedback(null);

    try {
      const result = await generateDailyExpeditionsRequest(tenant, serviceDate);

      if (result.created_count > 0) {
        const skippedSuffix =
          result.skipped_count > 0
            ? ` (${result.skipped_count} ya existentes omitidas)`
            : "";
        setFeedback({
          serviceDate,
          tone: "success",
          message: `Generadas ${result.created_count} expediciones para ${result.service_date}${skippedSuffix}.`,
        });
        onExpeditionsGenerated();
        return;
      }

      const infoMessage =
        result.skipped_count > 0
          ? `Jornada al día: las ${result.skipped_count} expediciones de ${result.service_date} ya estaban generadas.`
          : `No hay plantillas horarias activas aplicables para ${result.service_date}.`;

      setFeedback({
        serviceDate,
        tone: "info",
        message: infoMessage,
      });
    } catch (error: unknown) {
      const message =
        error instanceof DispatchApiError
          ? error.message
          : "No se pudieron generar las expediciones de la jornada.";
      setFeedback({
        serviceDate,
        tone: "danger",
        message,
      });
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <Card
      as="section"
      variant="default"
      padding="md"
      className="bw-dispatch-schedule-bar"
      aria-label="Control de fecha operativa y generación de expediciones"
    >
      <div className="bw-dispatch-schedule-bar__row">
        <div className="bw-dispatch-schedule-bar__heading">
          <div className="bw-dispatch-schedule-bar__title-line">
            <AppIcon name="calendar" size={18} />
            <h2 className="bw-dispatch-schedule-bar__title">
              Jornada operativa
            </h2>
            {serviceDate ? <Badge tone="info" label={serviceDate} /> : null}
          </div>
          <p className="bw-dispatch-schedule-bar__date-label">
            {formatServiceDateLabel(serviceDate)}
          </p>
        </div>

        <div className="bw-dispatch-schedule-bar__controls">
          <div className="bw-dispatch-schedule-bar__date-nav">
            <Button
              variant="secondary"
              size="sm"
              disabled={!serviceDate || isLoading || isGenerating}
              onClick={() => handleStepDate(-1)}
              aria-label="Día anterior"
            >
              <AppIcon name="chevron-left" size={14} />
            </Button>

            <div className="bw-dispatch-schedule-bar__date-input">
              <Input
                label="Fecha operativa"
                aria-label="Fecha operativa"
                type="date"
                controlSize="sm"
                fullWidth={false}
                value={serviceDate}
                disabled={isGenerating}
                onChange={(event) => handleDateInputChange(event.target.value)}
              />
            </div>

            <Button
              variant="secondary"
              size="sm"
              disabled={!serviceDate || isLoading || isGenerating}
              onClick={() => handleStepDate(1)}
              aria-label="Día siguiente"
            >
              <AppIcon name="chevron" size={14} />
            </Button>

            {isCustomDate ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={isLoading || isGenerating}
                onClick={() => onServiceDateChange(undefined)}
              >
                Hoy
              </Button>
            ) : null}
          </div>

          {canPlan ? (
            <Button
              variant="primary"
              size="sm"
              isLoading={isGenerating}
              disabled={!serviceDate || isLoading}
              onClick={() => void handleGenerateExpeditions()}
            >
              <AppIcon name="plus" size={14} />
              <span>
                {isGenerating ? "Generando..." : "Generar expediciones"}
              </span>
            </Button>
          ) : (
            <Badge tone="neutral" label="Planificación: solo lectura" />
          )}
        </div>
      </div>

      {activeFeedback ? (
        <div
          className={cn(
            "bw-dispatch-schedule-bar__feedback",
            `bw-dispatch-schedule-bar__feedback--${activeFeedback.tone}`,
          )}
          role={activeFeedback.tone === "danger" ? "alert" : "status"}
        >
          <span>{activeFeedback.message}</span>
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setFeedback(null)}
            aria-label="Cerrar aviso"
          >
            <AppIcon name="close" size={14} />
          </Button>
        </div>
      ) : null}
    </Card>
  );
}
