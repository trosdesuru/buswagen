"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@shared/lib/cn";
import { AppIcon, type AppIconName } from "./AppIcon";
import "./atoms.css";

export type AvatarKind = "employee" | "vehicle";
export type AvatarSize = "sm" | "lg";

export interface AvatarProps {
  readonly kind: AvatarKind;
  readonly size?: AvatarSize;
  readonly className?: string;
}

const AVATAR_IMAGES: Readonly<Record<AvatarKind, string>> = {
  employee: "/images/dispatch/employee-avatar.jpeg",
  vehicle: "/images/dispatch/vehicle-avatar.png",
};

const AVATAR_DIMENSIONS: Readonly<Record<AvatarSize, number>> = {
  sm: 32,
  lg: 42,
};

const AVATAR_FALLBACK_ICONS: Readonly<Record<AvatarKind, AppIconName>> = {
  employee: "profile",
  vehicle: "fleet",
};

const AVATAR_FALLBACK_ICON_SIZES: Readonly<Record<AvatarSize, number>> = {
  sm: 16,
  lg: 20,
};

export function Avatar({
  kind,
  size = "sm",
  className,
}: Readonly<AvatarProps>) {
  const src = AVATAR_IMAGES[kind];
  const dimension = AVATAR_DIMENSIONS[size];
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showFallback = failedSrc === src;

  return (
    <span
      className={cn(
        "bw-avatar",
        `bw-avatar--${kind}`,
        `bw-avatar--${size}`,
        className,
      )}
      aria-hidden="true"
    >
      {showFallback ? (
        <span className="bw-avatar__fallback">
          <AppIcon
            name={AVATAR_FALLBACK_ICONS[kind]}
            size={AVATAR_FALLBACK_ICON_SIZES[size]}
          />
        </span>
      ) : (
        <Image
          src={src}
          alt=""
          width={dimension}
          height={dimension}
          sizes={`${dimension}px`}
          onError={() => setFailedSrc(src)}
        />
      )}
    </span>
  );
}
