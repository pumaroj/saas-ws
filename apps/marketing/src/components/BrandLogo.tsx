import Image from "next/image";

const LOGO_SRC = "/images/brand/nucleo-flow-logo.webp";

type BrandLogoProps = {
  size?: number;
  className?: string;
  priority?: boolean;
};

/** Product mark — marketing only. */
export function BrandLogo({
  size = 28,
  className = "",
  priority = false,
}: BrandLogoProps) {
  return (
    <Image
      src={LOGO_SRC}
      alt="nucleoflow"
      width={size}
      height={size}
      priority={priority}
      className={`rounded-md object-contain ${className}`}
    />
  );
}
