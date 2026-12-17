import type { ReactNode } from "react";
import { cn } from "@shared/lib/cn";
import { Avatar, Button, type AvatarKind, type AvatarSize } from "../atoms";
import "./molecules.css";

export interface EntityCellProps {
  readonly primary: string;
  readonly secondary?: string;
  readonly avatar?: AvatarKind;
  readonly avatarSize?: AvatarSize;
  readonly leading?: ReactNode;
  readonly muted?: boolean;
  readonly onPrimaryClick?: () => void;
  readonly className?: string;
}

export function EntityCell({
  primary,
  secondary,
  avatar,
  avatarSize = "sm",
  leading,
  muted = false,
  onPrimaryClick,
  className,
}: Readonly<EntityCellProps>) {
  let leadingNode: ReactNode = null;
  if (leading !== undefined) {
    leadingNode = leading;
  } else if (avatar !== undefined) {
    leadingNode = <Avatar kind={avatar} size={avatarSize} />;
  }

  return (
    <div className={cn("bw-entity-cell", className)}>
      {leadingNode ? (
        <span className="bw-entity-cell__leading">{leadingNode}</span>
      ) : null}

      <span className="bw-entity-cell__copy">
        {onPrimaryClick ? (
          <Button
            variant="ghost"
            size="xs"
            className={cn(
              "bw-entity-cell__primary-btn",
              muted && "bw-entity-cell__primary--muted",
            )}
            onClick={onPrimaryClick}
          >
            {primary}
          </Button>
        ) : (
          <span
            className={cn(
              "bw-entity-cell__primary",
              muted && "bw-entity-cell__primary--muted",
            )}
          >
            {primary}
          </span>
        )}

        {secondary ? (
          <span className="bw-entity-cell__secondary">{secondary}</span>
        ) : null}
      </span>
    </div>
  );
}
