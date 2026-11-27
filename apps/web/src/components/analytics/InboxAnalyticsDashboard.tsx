import Link from "next/link";
import type { InboxAnalytics } from "@/lib/analytics/queries";

function formatMinutes(mins: number | null): string {
  if (mins == null) return "—";
  if (mins < 1) return `${Math.round(mins * 60)}s`;
  if (mins < 60) return `${mins.toFixed(1)} min`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return `${h}h ${m}m`;
}

function MetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <p className="text-theme-sm text-gray-500 dark:text-gray-400">{label}</p>
      <h4 className="mt-2 text-2xl font-bold text-gray-800 dark:text-white/90">
        {value}
      </h4>
      {hint ? (
        <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function InboxAnalyticsDashboard({ data }: { data: InboxAnalytics }) {
  const maxBar = Math.max(
    1,
    ...data.volume14d.map((d) => d.inbound + d.outbound),
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 md:gap-6">
        <MetricCard
          label="Abiertas"
          value={data.open}
          hint={`${data.pending} pending · ${data.unassigned} sin asignar`}
        />
        <MetricCard
          label="Resueltas"
          value={data.resolved}
          hint="Estado resolved"
        />
        <MetricCard
          label="No leídos"
          value={data.unreadTotal}
          hint="Suma unread en conversaciones"
        />
        <MetricCard
          label="1ª respuesta (FRT)"
          value={formatMinutes(data.avgFirstResponseMinutes)}
          hint={
            data.frtSampleSize
              ? `Media · ${data.frtSampleSize} chats (30d)`
              : "Sin muestra aún"
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-4">
        <MetricCard
          label="Inbound 7d"
          value={data.inbound7d}
          hint={`${data.inbound30d} en 30 días`}
        />
        <MetricCard
          label="Outbound 7d"
          value={data.outbound7d}
          hint={`${data.outbound30d} en 30 días`}
        />
        <MetricCard
          label="Outbox pendiente/fallido"
          value={data.failedOutbox}
          hint="Reintento en Canales"
        />
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <p className="text-theme-sm text-gray-500 dark:text-gray-400">
            Acciones
          </p>
          <div className="mt-3 flex flex-col gap-2 text-sm">
            <Link
              href="/conversations"
              className="text-brand-600 hover:underline dark:text-brand-400"
            >
              Ir al inbox
            </Link>
            <Link
              href="/channels"
              className="text-brand-600 hover:underline dark:text-brand-400"
            >
              Canales / outbox
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 md:gap-6">
        <MetricCard
          label="CSAT medio (30d)"
          value={
            data.csatAvg != null ? data.csatAvg.toFixed(2) : "—"
          }
          hint={
            data.csatCount30d
              ? `${data.csatCount30d} respuestas · escala 1–5`
              : "Activa CSAT en Organización"
          }
        />
        <MetricCard
          label="SLA 1ª respuesta"
          value={
            data.slaEnabled ? data.slaFirstResponseBreached : "—"
          }
          hint={
            data.slaEnabled
              ? `Breaches · umbral ${data.slaFirstResponseMinutes} min`
              : "Activa en Configuración → SLA"
          }
        />
        <MetricCard
          label="SLA resolución"
          value={
            data.slaEnabled ? data.slaResolutionBreached : "—"
          }
          hint={
            data.slaEnabled
              ? `Breaches · umbral ${data.slaResolutionMinutes} min`
              : "Opcional"
          }
        />
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <p className="text-theme-sm text-gray-500 dark:text-gray-400">
            Distribución CSAT
          </p>
          <div className="mt-3 flex h-24 items-end gap-2">
            {data.csatDistribution.map((count, i) => {
              const max = Math.max(1, ...data.csatDistribution);
              const h = Math.round((count / max) * 100);
              return (
                <div
                  key={i}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                  title={`${i + 1}★: ${count}`}
                >
                  <span className="text-[10px] text-gray-400">{count}</span>
                  <div className="flex h-16 w-full max-w-[36px] flex-col justify-end overflow-hidden rounded-md bg-gray-100 dark:bg-white/5">
                    <div
                      className="bg-brand-500 w-full"
                      style={{ height: `${h}%`, minHeight: count ? 2 : 0 }}
                    />
                  </div>
                  <span className="text-[10px] text-gray-500">{i + 1}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              Volumen 14 días
            </h3>
            <p className="text-xs text-gray-500">
              Mensajes públicos inbound / outbound por día
            </p>
          </div>
          <div className="flex gap-3 text-[11px] text-gray-500">
            <span className="flex items-center gap-1">
              <span className="bg-brand-500 inline-block h-2 w-2 rounded-sm" />{" "}
              Inbound
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-2 w-2 rounded-sm bg-gray-400" />{" "}
              Outbound
            </span>
          </div>
        </div>

        <div className="flex h-48 items-end gap-1.5 sm:gap-2">
          {data.volume14d.map((d) => {
            const total = d.inbound + d.outbound;
            const h = Math.round((total / maxBar) * 100);
            const inPct = total ? Math.round((d.inbound / total) * 100) : 0;
            const label = d.date.slice(5); // MM-DD
            return (
              <div
                key={d.date}
                className="flex min-w-0 flex-1 flex-col items-center gap-1"
                title={`${d.date}: in ${d.inbound} · out ${d.outbound}`}
              >
                <div className="flex h-40 w-full max-w-[28px] flex-col justify-end overflow-hidden rounded-md bg-gray-100 dark:bg-white/5">
                  <div
                    className="flex w-full flex-col justify-end"
                    style={{ height: `${h}%` }}
                  >
                    <div
                      className="bg-brand-500 w-full"
                      style={{ height: `${inPct}%`, minHeight: d.inbound ? 2 : 0 }}
                    />
                    <div
                      className="w-full bg-gray-400"
                      style={{
                        height: `${100 - inPct}%`,
                        minHeight: d.outbound ? 2 : 0,
                      }}
                    />
                  </div>
                </div>
                <span className="text-[9px] text-gray-400 sm:text-[10px]">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
