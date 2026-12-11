export interface DispatchBrandHeaderProps {
  readonly brandName?: string;
  readonly organizationName?: string;
}

export function DispatchBrandHeader({
  brandName = "Buswagen",
  organizationName,
}: Readonly<DispatchBrandHeaderProps>) {
  const headingText = organizationName
    ? `${brandName} · ${organizationName}`
    : brandName;

  return (
    <header className="bw-dispatch-brand-header">
      <h1>{headingText}</h1>
    </header>
  );
}
