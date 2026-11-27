"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandLogo } from "./BrandLogo";
import { BrandWordmark } from "./BrandWordmark";
import { Button } from "./Button";
import { getAppUrl } from "@/lib/urls";

const links = [
  { href: "/#producto", label: "Producto" },
  { href: "/#para-quien", label: "Para quién" },
  { href: "/#como", label: "Cómo funciona" },
];

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const appUrl = getAppUrl();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 transition-all ${
        scrolled ? "bg-canvas/90 shadow-craft-nav backdrop-blur-md" : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-2 text-[16px]">
          <BrandLogo size={28} priority />
          <BrandWordmark className="text-[16px]" />
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-[16px] text-ink transition hover:underline hover:underline-offset-4"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href={`${appUrl}/signin`}
            className="hidden text-[16px] text-ink sm:inline hover:underline hover:underline-offset-4"
          >
            Entrar
          </Link>
          <Button href={`${appUrl}/signup`} variant="pill">
            Probar gratis
          </Button>
        </div>
      </div>
    </header>
  );
}
