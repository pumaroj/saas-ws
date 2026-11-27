type BrandWordmarkProps = {
  className?: string;
  /** Color for "nucleo" — defaults to current text color via inherit. */
  nucleoClassName?: string;
  flowClassName?: string;
};

/**
 * Brand wordmark: nucleo + flow (green), matching product logo.
 * Panel-only — do not import into marketing.
 */
export function BrandWordmark({
  className = "",
  nucleoClassName = "",
  flowClassName = "text-brand-500",
}: BrandWordmarkProps) {
  return (
    <span className={`inline-flex items-baseline font-semibold tracking-tight ${className}`}>
      <span className={nucleoClassName}>nucleo</span>
      <span className={flowClassName}>flow</span>
    </span>
  );
}
