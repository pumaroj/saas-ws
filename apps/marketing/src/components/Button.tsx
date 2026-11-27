import Link from "next/link";

type Variant = "primary" | "ghost" | "pill";

const styles: Record<Variant, string> = {
  primary:
    "rounded-lg bg-brand px-8 py-4 text-[16px] font-medium text-white shadow-craft-nav transition hover:bg-brand-deep hover:shadow-craft-md",
  ghost:
    "rounded-lg border border-ash bg-transparent px-8 py-4 text-[16px] font-medium text-ink transition hover:border-brand/40 hover:bg-brand-soft/60",
  pill: "rounded-lg bg-brand px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-brand-deep hover:shadow-craft-md",
};

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: Variant;
  className?: string;
};

export function Button({ href, children, variant = "primary", className = "" }: Props) {
  return (
    <Link href={href} className={`inline-flex items-center justify-center ${styles[variant]} ${className}`}>
      {children}
    </Link>
  );
}
