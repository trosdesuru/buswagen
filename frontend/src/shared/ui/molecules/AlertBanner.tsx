import type { ReactNode } from "react";
import { t } from "@shared/i18n";
import { cn } from "@shared/lib/cn";
import type { SemanticTone } from "@shared/model/session";
import { AppIcon, Button, type AppIconName } from "../atoms";
import "./molecules.css";

export type AlertBannerTone = Extract<
  SemanticTone,
  "info" | "warning" | "danger" | "success"
>;

export type AlertBannerLiveMode = "auto" | "off";

export interface AlertBannerProps {
  readonly tone?: AlertBannerTone;
  readonly title?: string;
  readonly children: ReactNode;
  readonly icon?: AppIconName | false;
  readonly action?: ReactNode;
  readonly onDismiss?: () => void;
  readonly dismissLabel?: string;
  readonly live?: AlertBannerLiveMode;
  readonly className?: string;
}

const DEFAULT_TONE_ICONS: Readonly<
  Partial<Record<AlertBannerTone, AppIconName>>
> = {
  success: "check",
  warning: "alert",
  danger: "alert",
};

export function AlertBanner({
  tone = "info",
  title,
  children,
  icon,
  action,
  onDismiss,
  dismissLabel,
  live = "auto",
  className,
}: Readonly<AlertBannerProps>) {
  const resolvedIcon =
    icon === false ? undefined : (icon ?? DEFAULT_TONE_ICONS[tone]);

  const containerClasses = cn(
    "bw-alert-banner",
    `bw-alert-banner--${tone}`,
    className,
  );

  const content = (
    <>
      <div className="bw-alert-banner__main">
        {resolvedIcon ? (
          <AppIcon
            name={resolvedIcon}
            size={16}
            className="bw-alert-banner__icon"
          />
        ) : null}
        <div className="bw-alert-banner__copy">
          {title ? <p className="bw-alert-banner__title">{title}</p> : null}
          <div className="bw-alert-banner__body">{children}</div>
        </div>
      </div>

      {action || onDismiss ? (
        <div className="bw-alert-banner__actions">
          {action ?? null}
          {onDismiss ? (
            <Button
              variant="borderless"
              size="xs"
              className="bw-alert-banner__dismiss"
              onClick={onDismiss}
              aria-label={dismissLabel ?? t("common.close")}
            >
              <AppIcon name="close" size={14} />
            </Button>
          ) : null}
        </div>
      ) : null}
    </>
  );

  if (live === "off") {
    return (
      <div role="note" className={containerClasses}>
        {content}
      </div>
    );
  }

  if (tone === "danger" || tone === "warning") {
    return (
      <div role="alert" className={containerClasses}>
        {content}
      </div>
    );
  }

  return <output className={containerClasses}>{content}</output>;
}
