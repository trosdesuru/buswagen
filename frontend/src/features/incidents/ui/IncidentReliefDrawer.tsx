"use client";

import { useState, type ReactNode } from "react";
import type {
  IncidentResolutionStatus,
  IncidentResolvePayload,
} from "@entities/incident";
import { t } from "@shared/i18n";
import { AppIcon, Button } from "@shared/ui/atoms";
import { AlertBanner } from "@shared/ui/molecules";
import { SideDrawer } from "@shared/ui/organisms";
import type {
  IncidentCardViewModel,
  ReliefCandidatesViewModel,
} from "../model/incidentAdapter";
import {
  HOT_SWAP_RELIEF_FORM_ID,
  HotSwapReliefForm,
} from "./HotSwapReliefForm";
import { IncidentToneBadge } from "./IncidentBadges";

export interface IncidentReliefDrawerProps {
  readonly incident: IncidentCardViewModel;
  readonly candidates: ReliefCandidatesViewModel | null;
  readonly isLoadingCandidates: boolean;
  readonly candidatesError: string | null;
  readonly isSubmitting: boolean;
  readonly mutationError: string | null;
  readonly onClose: () => void;
  readonly onResolve: (
    incidentId: string,
    payload: IncidentResolvePayload,
  ) => Promise<void>;
}

function getSubmitButtonLabel(
  isSubmitting: boolean,
  targetStatus: IncidentResolutionStatus,
): string {
  if (isSubmitting) {
    return t("common.saving");
  }
  if (targetStatus === "resolved") {
    return "Aplicar relevo y resolver";
  }
  return "Guardar en gestión";
}

function ResolvedSummarySection({
  incident,
}: Readonly<{ incident: IncidentCardViewModel }>) {
  return (
    <section className="bw-incident-drawer__resolved-box">
      <div className="bw-incident-drawer__resolved-header">
        <span className="bw-incidents__feedback-copy">
          <AppIcon name="check" />
          <span>Incidencia resuelta</span>
        </span>
        {incident.resolvedAtLabel ? (
          <span className="bw-incident-drawer__candidate-meta">
            Cierre {incident.resolvedAtLabel} UTC
          </span>
        ) : null}
      </div>

      <dl className="bw-incident-drawer__resolved-grid">
        <div>
          <dt>Vehículo de relevo</dt>
          <dd>
            {incident.replacementVehicleLabel ?? "Sin sustitución de unidad"}
          </dd>
        </div>
        <div>
          <dt>Conductor de relevo</dt>
          <dd>
            {incident.replacementDriverLabel ?? "Sin sustitución de conductor"}
          </dd>
        </div>
      </dl>

      {incident.resolutionNotes ? (
        <p className="bw-incident-drawer__resolved-notes">
          {incident.resolutionNotes}
        </p>
      ) : null}
    </section>
  );
}

function ReadOnlyNoticeSection() {
  return (
    <AlertBanner tone="warning" title={t("common.readOnlyMode")} live="off">
      Solo Jefatura de Tráfico, Inspección o Dirección pueden ejecutar relevos
      en caliente y cerrar incidencias.
    </AlertBanner>
  );
}

export function IncidentReliefDrawer({
  incident,
  candidates,
  isLoadingCandidates,
  candidatesError,
  isSubmitting,
  mutationError,
  onClose,
  onResolve,
}: Readonly<IncidentReliefDrawerProps>) {
  const [targetStatus, setTargetStatus] =
    useState<IncidentResolutionStatus>("resolved");

  function handleSafeClose(): void {
    if (!isSubmitting) {
      onClose();
    }
  }

  let bodySection: ReactNode;
  if (incident.isResolved) {
    bodySection = <ResolvedSummarySection incident={incident} />;
  } else if (incident.canResolve) {
    bodySection = (
      <HotSwapReliefForm
        key={`${incident.id}-v${incident.version}`}
        incident={incident}
        candidates={candidates}
        isLoadingCandidates={isLoadingCandidates}
        candidatesError={candidatesError}
        isSubmitting={isSubmitting}
        mutationError={mutationError}
        onResolve={onResolve}
        onTargetStatusChange={setTargetStatus}
      />
    );
  } else {
    bodySection = <ReadOnlyNoticeSection />;
  }

  const drawerSubtitle = (
    <>
      <span className="bw-incidents__service-code">{incident.serviceCode}</span>
      <IncidentToneBadge
        label={incident.statusLabel}
        tone={incident.statusTone}
      />
      <IncidentToneBadge
        label={incident.severityLabel}
        tone={incident.severityTone}
      />
      <span>
        {incident.lineLabel} · {incident.scheduleWindow} UTC
      </span>
    </>
  );

  const drawerFooter = (
    <div className="bw-incident-drawer__footer">
      <Button
        variant="secondary"
        size="sm"
        onClick={handleSafeClose}
        disabled={isSubmitting}
      >
        {t("common.close")}
      </Button>

      {incident.canResolve ? (
        <Button
          type="submit"
          form={HOT_SWAP_RELIEF_FORM_ID}
          variant="primary"
          size="sm"
          isLoading={isSubmitting}
          disabled={isSubmitting}
        >
          {getSubmitButtonLabel(isSubmitting, targetStatus)}
        </Button>
      ) : null}
    </div>
  );

  return (
    <SideDrawer
      title={incident.title}
      subtitle={drawerSubtitle}
      closeLabel={t("common.close")}
      closeDisabled={isSubmitting}
      className="bw-incident-drawer"
      footer={drawerFooter}
      onClose={handleSafeClose}
    >
      <section className="bw-incident-drawer__summary">
        <div className="bw-incident-drawer__summary-meta">
          <span>
            {incident.typeLabel} · Reportada por{" "}
            <strong>{incident.reportedByRoleLabel}</strong>
          </span>
          <span className="bw-incidents__meta-item tabular-nums">
            <AppIcon name="clock" size={14} />
            {incident.reportedAtLabel} UTC · v{incident.version}
          </span>
        </div>

        {incident.description ? (
          <p className="bw-incident-drawer__description">
            {incident.description}
          </p>
        ) : null}

        <div className="bw-incident-drawer__resources">
          <div className="bw-incident-drawer__resource-item">
            <AppIcon name="fleet" size={15} />
            <span>{incident.originalVehicleLabel}</span>
          </div>
          <div className="bw-incident-drawer__resource-item">
            <AppIcon name="profile" size={15} />
            <span>{incident.originalDriverLabel}</span>
          </div>
        </div>
      </section>

      {bodySection}
    </SideDrawer>
  );
}
