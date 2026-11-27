import Link from "next/link";
import { BrandLogo } from "./BrandLogo";
import { BrandWordmark } from "./BrandWordmark";
import { getAppUrl } from "@/lib/urls";

export function SiteFooter() {
  const appUrl = getAppUrl();

  return (
    <footer className="border-t border-ash/80 bg-canvas">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-8 px-6 py-16 lg:flex-row lg:items-start lg:justify-between lg:px-10">
        <div>
          <p className="flex items-center gap-2 text-[16px]">
            <BrandLogo size={24} />
            <BrandWordmark />
          </p>
          <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-graphite">
            Conversaciones claras para vender, atender y acompañar.
          </p>
        </div>
        <div className="flex gap-12 text-[14px] text-graphite">
          <div className="flex flex-col gap-2">
            <Link href="/#producto" className="hover:text-ink">
              Producto
            </Link>
            <Link href="/#para-quien" className="hover:text-ink">
              Para quién
            </Link>
            <Link href="/#como" className="hover:text-ink">
              Cómo funciona
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <Link href={`${appUrl}/signin`} className="hover:text-ink">
              Entrar
            </Link>
            <Link href={`${appUrl}/signup`} className="hover:text-ink">
              Crear cuenta
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <Link href="/terminos" className="hover:text-ink">
              Términos
            </Link>
            <Link href="/privacidad" className="hover:text-ink">
              Privacidad
            </Link>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-[1280px] px-6 pb-10 text-[12px] text-stone lg:px-10">
        © {new Date().getFullYear()} nucleoflow · Canales no oficiales:
        riesgo asumido por el cliente (ver Términos §4).
      </div>
    </footer>
  );
}
