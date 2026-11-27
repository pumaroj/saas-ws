import { Button } from "@/components/Button";
import { HeroVisual } from "@/components/HeroVisual";
import { Reveal } from "@/components/Reveal";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getAppUrl } from "@/lib/urls";

const features = [
  {
    label: "Bandeja",
    title: "Todo en un solo lugar",
    body: "Conversaciones listas para tu equipo, sin saltar entre pantallas.",
    tint: "bg-mint",
  },
  {
    label: "Respuestas",
    title: "Ayuda con tu tono",
    body: "Sugerencias claras cuando hace falta, y personas cuando importa.",
    tint: "bg-marigold",
  },
  {
    label: "Flujos",
    title: "Orden sin fricción",
    body: "Enruta, etiqueta y prioriza sin que quien escribe lo note.",
    tint: "bg-periwinkle",
  },
  {
    label: "Conocimiento",
    title: "Respuestas con contexto",
    body: "Tu información de negocio lista para contestar con claridad.",
    tint: "bg-sky",
  },
];

const steps = [
  {
    n: "01",
    title: "Conecta tu número",
    body: "Vincula el canal en minutos y empieza a recibir mensajes.",
  },
  {
    n: "02",
    title: "Invita a tu equipo",
    body: "Roles claros para vender, atender y acompañar juntos.",
  },
  {
    n: "03",
    title: "Atiende con ritmo",
    body: "Menos ruido, más conversaciones que avanzan.",
  },
];

const audience = [
  { title: "Equipos de venta", body: "Cierra con contexto, no con hilos perdidos." },
  { title: "Atención", body: "Prioriza lo urgente sin perder el tono." },
  { title: "Operaciones", body: "Un flujo limpio de principio a fin." },
];

export default function HomePage() {
  const appUrl = getAppUrl();

  return (
    <>
      <SiteHeader />

      <main>
        {/* Hero — sky textured full-bleed */}
        <section className="relative overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(in oklab, rgb(158, 212, 239) 0%, rgb(209, 238, 249) 55%, #fff3e7 100%)",
            }}
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.18]"
            style={{
              backgroundImage: "radial-gradient(#030302 0.6px, transparent 0.6px)",
              backgroundSize: "14px 14px",
            }}
            aria-hidden
          />

          <div className="relative mx-auto max-w-[1280px] px-6 pb-20 pt-16 text-center lg:px-10 lg:pb-28 lg:pt-24">
            <h1 className="anim-rise mx-auto max-w-[18ch] font-serif text-[40px] font-normal leading-[1.1] tracking-[-1.8px] text-ink sm:text-[56px] sm:tracking-[-2.24px] lg:text-[66px] lg:tracking-[-2.64px]">
              Tu espacio para conversaciones que importan
            </h1>
            <p className="anim-rise anim-rise-delay-1 mx-auto mt-6 max-w-xl text-[16px] leading-relaxed tracking-[-0.24px] text-graphite sm:text-[18px]">
              Menos ruido. Más claridad para vender, atender y acompañar — con la misma disciplina
              visual.
            </p>
            <div className="anim-rise anim-rise-delay-2 mt-10 flex flex-wrap items-center justify-center gap-3">
              <Button href={`${appUrl}/signup`} variant="primary">
                Probar gratis
              </Button>
              <Button href="#producto" variant="ghost">
                Ver producto
              </Button>
            </div>

            <HeroVisual />
          </div>
        </section>

        {/* Feature grid */}
        <section id="producto" className="bg-canvas">
          <div className="mx-auto max-w-[1280px] px-6 py-[96px] lg:px-10 lg:py-[120px]">
            <Reveal>
              <p className="text-center text-[14px] font-medium text-graphite">Producto</p>
              <h2 className="mx-auto mt-3 max-w-[20ch] text-center font-serif text-[36px] leading-[1.15] tracking-[-0.72px] text-ink sm:text-[46px] sm:tracking-[-1.38px]">
                Menos ruido. Más conversación.
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-center text-[16px] leading-relaxed text-graphite">
                Componentes pensados para vender, atender y acompañar — con la misma calma visual.
              </p>
            </Reveal>

            <div className="mt-14 grid gap-5 sm:grid-cols-2">
              {features.map((f, i) => (
                <Reveal key={f.label} delayMs={i * 80}>
                  <article className="rounded-xl border border-ash/70 bg-white p-6 shadow-craft-xl sm:p-8">
                    <span
                      className={`inline-block rounded-md ${f.tint} px-3 py-1 text-[12px] font-medium text-ink`}
                    >
                      {f.label}
                    </span>
                    <h3 className="mt-4 font-serif text-[24px] leading-[1.2] tracking-[-0.48px] text-ink">
                      {f.title}
                    </h3>
                    <p className="mt-2 text-[16px] leading-relaxed text-graphite">{f.body}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Audience */}
        <section id="para-quien" className="bg-canvas">
          <div className="mx-auto max-w-[1280px] px-6 pb-[96px] lg:px-10 lg:pb-[120px]">
            <Reveal>
              <h2 className="mx-auto max-w-[18ch] text-center font-serif text-[36px] leading-[1.15] tracking-[-0.72px] text-ink sm:text-[46px] sm:tracking-[-1.38px]">
                Hecho para equipos que hablan con clientes
              </h2>
            </Reveal>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {audience.map((a, i) => (
                <Reveal key={a.title} delayMs={i * 90}>
                  <div className="rounded-xl bg-white/80 p-6 shadow-craft-xl ring-1 ring-ash/50">
                    <h3 className="font-serif text-[24px] tracking-[-0.48px] text-ink">{a.title}</h3>
                    <p className="mt-2 text-[16px] leading-relaxed text-graphite">{a.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Steps */}
        <section id="como" className="bg-canvas">
          <div className="mx-auto max-w-[1280px] px-6 pb-[96px] lg:px-10 lg:pb-[120px]">
            <Reveal>
              <h2 className="text-center font-serif text-[36px] leading-[1.15] tracking-[-0.72px] text-ink sm:text-[46px] sm:tracking-[-1.38px]">
                Tres pasos. Y ya estás en marcha
              </h2>
            </Reveal>
            <div className="mt-14 grid gap-8 md:grid-cols-3">
              {steps.map((s, i) => (
                <Reveal key={s.n} delayMs={i * 100}>
                  <div className="text-center md:text-left">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-marigold text-[14px] font-medium text-ink">
                      {s.n}
                    </span>
                    <h3 className="mt-4 font-serif text-[24px] tracking-[-0.48px] text-ink">{s.title}</h3>
                    <p className="mt-2 text-[16px] leading-relaxed text-graphite">{s.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonial */}
        <section className="bg-canvas">
          <div className="mx-auto max-w-[800px] px-6 pb-[96px] text-center lg:px-10 lg:pb-[120px]">
            <Reveal>
              <blockquote className="font-serif text-[28px] italic leading-[1.25] tracking-[-0.6px] text-ink sm:text-[36px] sm:tracking-[-0.72px]">
                “Por fin el equipo ve lo mismo. Menos idas y vueltas, más conversaciones que cierran.”
              </blockquote>
              <div className="mt-8 flex items-center justify-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-periwinkle text-[14px] font-medium text-ink">
                  C
                </div>
                <div className="text-left">
                  <p className="text-[14px] font-medium text-ink">Carla M.</p>
                  <p className="text-[13px] text-stone">Operaciones</p>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-canvas pb-[96px] lg:pb-[120px]">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <Reveal>
              <div className="relative overflow-hidden rounded-xl px-8 py-16 text-center shadow-craft-xl sm:px-16">
                <div
                  className="absolute inset-0"
                  style={{
                    background: "linear-gradient(in oklab, #9ed4ef 0%, #d1eef9 50%, #fff3e7 100%)",
                  }}
                  aria-hidden
                />
                <div
                  className="torn anim-float absolute -left-8 top-6 h-24 w-32 bg-mint opacity-80"
                  aria-hidden
                />
                <div
                  className="torn anim-float-alt absolute -right-6 bottom-4 h-20 w-28 bg-marigold opacity-80"
                  aria-hidden
                />
                <div className="relative">
                  <h2 className="font-serif text-[36px] leading-[1.15] tracking-[-0.72px] text-ink sm:text-[46px] sm:tracking-[-1.38px]">
                    Empieza hoy. Sin fricción.
                  </h2>
                  <p className="mx-auto mt-4 max-w-md text-[16px] text-graphite">
                    Crea tu espacio, invita al equipo y atiende con más calma.
                  </p>
                  <div className="mt-8">
                    <Button
                      href={`${appUrl}/signup`}
                      variant="pill"
                      className="px-8 py-3 text-[16px]"
                    >
                      Probar gratis
                    </Button>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
