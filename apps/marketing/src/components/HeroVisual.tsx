export function HeroVisual() {
  return (
    <div className="relative mx-auto mt-14 w-full max-w-[920px] anim-soft-in">
      {/* Collage pastels */}
      <div
        className="torn anim-float absolute -left-6 top-8 h-28 w-40 bg-mint opacity-90 shadow-craft-md sm:-left-10"
        aria-hidden
      />
      <div
        className="torn anim-float-alt absolute -right-4 bottom-16 h-24 w-36 bg-marigold opacity-90 shadow-craft-md sm:-right-8"
        aria-hidden
      />
      <div
        className="torn anim-float-slow absolute right-10 -top-4 h-16 w-24 bg-periwinkle opacity-80 shadow-craft-md"
        aria-hidden
      />

      {/* Floating product card */}
      <div className="relative overflow-hidden rounded-xl border border-ash/60 bg-white p-5 shadow-craft-xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-stone" />
            <span className="h-2.5 w-2.5 rounded-full bg-stone" />
            <span className="h-2.5 w-2.5 rounded-full bg-stone" />
          </div>
          <span className="rounded-md bg-mint/50 px-3 py-1 text-[12px] font-medium text-ink">
            En vivo
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_1.4fr]">
          <div className="space-y-2 rounded-lg bg-linen p-3">
            {["Ana · pedido #4821", "Luis · consulta stock", "Marta · seguimiento"].map((row, i) => (
              <div
                key={row}
                className={`rounded-md px-3 py-2.5 text-[13px] ${
                  i === 0 ? "bg-white text-ink shadow-sm" : "text-graphite"
                }`}
              >
                {row}
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-ash/70 bg-white p-4">
            <p className="text-[12px] font-medium uppercase tracking-wide text-stone">Conversación</p>
            <div className="mt-3 space-y-3">
              <div className="max-w-[85%] rounded-lg rounded-tl-sm bg-cloud px-3 py-2 text-[14px] text-ink">
                Hola, ¿tienen el modelo en negro?
              </div>
              <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-sm bg-sky/40 px-3 py-2 text-[14px] text-ink">
                Sí — te confirmo disponibilidad y te ayudo a reservarlo.
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <div className="h-9 flex-1 rounded-lg border border-ash bg-linen" />
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-[12px] text-white">
                →
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
