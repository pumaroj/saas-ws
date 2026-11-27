type BrandWordmarkProps = {
  className?: string;
  nucleoClassName?: string;
  flowClassName?: string;
};

/**
 * Brand wordmark: nucleo + flow (green).
 * Marketing-only — do not import into the panel.
 */
export function BrandWordmark({
  className = "",
  nucleoClassName = "text-ink",
  flowClassName = "text-brand",
}: BrandWordmarkProps) {
  return (
    <span className={`inline-flex items-baseline font-medium tracking-[-0.02em] ${className}`}>
      <span className={nucleoClassName}>nucleo</span>
      <span className={flowClassName}>flow</span>
    </span>
  );
}
