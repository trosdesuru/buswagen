import "./atoms.css";

export type AvatarKind = "employee" | "vehicle";
export type AvatarSize = "sm" | "lg";

export interface AvatarProps {
  readonly kind: AvatarKind;
  readonly size?: AvatarSize;
}

const AVATAR_IMAGES: Record<AvatarKind, string> = {
  employee: "/images/dispatch/employee-avatar.jpeg",
  vehicle: "/images/dispatch/vehicle-avatar.png",
};

export function Avatar({ kind, size = "sm" }: Readonly<AvatarProps>) {
  return (
    <span
      className={`bw-avatar bw-avatar--${kind} bw-avatar--${size}`}
      aria-hidden="true"
    >
      <img src={AVATAR_IMAGES[kind]} alt="" />
    </span>
  );
}
