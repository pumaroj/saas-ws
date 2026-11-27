import Link from "next/link";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

type Props = {
  title: string;
  updated: string;
  children: React.ReactNode;
};

export function LegalDoc({ title, updated, children }: Props) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[720px] px-6 py-16 lg:px-10">
        <p className="text-[13px] text-stone">
          <Link href="/" className="hover:text-ink">
            Inicio
          </Link>
          <span className="mx-2">/</span>
          {title}
        </p>
        <h1 className="font-serif mt-4 text-[36px] leading-tight tracking-[-0.02em] text-ink sm:text-[44px]">
          {title}
        </h1>
        <p className="mt-3 text-[14px] text-graphite">
          Última actualización: {updated}
        </p>
        <div className="legal-prose mt-10 space-y-6 text-[16px] leading-relaxed text-graphite">
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
