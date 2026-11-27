import Image from "next/image";
import React from "react";

type Size = 16 | 20 | 24 | 32 | 40 | 48 | 56 | 64;

type Props = {
  size?: Size;
  className?: string;
  /** Accessible label; empty = decorative */
  alt?: string;
};

const SIZE_CLASS: Record<Size, string> = {
  16: "h-4 w-4",
  20: "h-5 w-5",
  24: "h-6 w-6",
  32: "h-8 w-8",
  40: "h-10 w-10",
  48: "h-12 w-12",
  56: "h-14 w-14",
  64: "h-16 w-16",
};

/**
 * WhatsApp channel mark (logo-ws.webp) — not the nucleoflow company logo.
 * Square assets under /images/whatsapp/; CSS locks 1:1 so flex never stretches.
 */
export function WhatsAppIcon({
  size = 20,
  className = "",
  alt = "WhatsApp",
}: Props) {
  const src =
    size <= 24
      ? "/images/whatsapp/icon-64.webp"
      : size <= 48
        ? "/images/whatsapp/icon-128.webp"
        : "/images/whatsapp/logo-ws.webp";

  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      unoptimized
      className={`${SIZE_CLASS[size]} max-h-none max-w-none shrink-0 object-contain aspect-square ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
