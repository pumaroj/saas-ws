import { AddChannelForm } from "@/components/channels/AddChannelForm";
import { ConfigureCloudForm } from "@/components/channels/ConfigureCloudForm";
import { ConfigureEvolutionForm } from "@/components/channels/ConfigureEvolutionForm";
import { EmbeddedSignupButton } from "@/components/channels/EmbeddedSignupButton";
import { OutboxRedrivePanel } from "@/components/channels/OutboxRedrivePanel";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import { countFailedOutbox } from "@/lib/conversations/outbox";
import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Canales | nucleoflow",
  description: "Canales WhatsApp conectados",
};

function statusLabel(status: string) {
  switch (status) {
    case "active":
      return "Activo";
    case "pending":
      return "Pendiente Meta";
    case "draft":
      return "Borrador";
    case "error":
      return "Error";
    default:
      return status;
  }
}

function typeLabel(type: string) {
  switch (type) {
    case "whatsapp_cloud":
      return "Meta Cloud";
    case "whatsapp_evolution":
      return "Evolution";
    case "whatsapp_baileys":
      return "Baileys";
    default:
      return type;
  }
}

export default async function ChannelsPage() {
  const org = await getCurrentOrg();
  const supabase = await createClient();
  const apiBase =
    process.env.API_URL?.replace(/\/+$/, "") ?? "http://localhost:4000";

  const [{ data: channels }, outboxPending] = await Promise.all([
    org
      ? supabase
          .from("channels")
          .select(
            "id, name, type, status, phone_e164, phone_number_id, waba_id, created_at",
          )
          .eq("organization_id", org.organizationId)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    countFailedOutbox(),
  ]);

  const list = channels ?? [];
  const marketingBase = (
    process.env.NEXT_PUBLIC_MARKETING_URL ||
    process.env.MARKETING_URL ||
    "http://localhost:3010"
  ).replace(/\/+$/, "");
  const termsUrl = `${marketingBase}/terminos`;

  const metaAppId =
    process.env.NEXT_PUBLIC_META_APP_ID || process.env.META_APP_ID || "";
  const metaConfigId =
    process.env.NEXT_PUBLIC_META_EMBEDDED_CONFIG_ID ||
    process.env.META_EMBEDDED_CONFIG_ID ||
    "";
  const graphVersion =
    process.env.NEXT_PUBLIC_META_GRAPH_API_VERSION ||
    process.env.META_GRAPH_API_VERSION ||
    "v21.0";
  const embeddedReady = Boolean(metaAppId && metaConfigId);
  const embedded = embeddedReady
    ? { appId: metaAppId, configId: metaConfigId, graphVersion }
    : null;
  const canManage = org?.role === "owner" || org?.role === "admin";

  return (
    <div>
      <PageBreadcrumb pageTitle="Canales" />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex max-w-xl gap-3">
          <WhatsAppIcon size={40} className="mt-0.5" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Meta Cloud (recomendado) u opciones Evolution / Baileys (opt-in, riesgo
            asumido por tu organización — ver{" "}
            <a
              href={termsUrl}
              target="_blank"
              rel="noreferrer"
              className="text-brand-600 underline underline-offset-2"
            >
              Términos §4
            </a>
            ).
          </p>
        </div>
        <AddChannelForm termsUrl={termsUrl} />
      </div>

      {embedded && canManage ? (
        <div className="mb-6 rounded-2xl border border-brand-200 bg-brand-50/30 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
            <WhatsAppIcon size={20} alt="" />
            Conectar WhatsApp con Meta
          </h3>
          <p className="mt-1 text-xs text-gray-500">
            Embedded Signup crea o actualiza un canal Cloud con WABA, phone
            number id y business token. También puedes pegar credenciales a mano
            abajo.
          </p>
          <EmbeddedSignupButton
            appId={embedded.appId}
            configId={embedded.configId}
            graphVersion={embedded.graphVersion}
          />
        </div>
      ) : canManage ? (
        <p className="mb-6 rounded-xl border border-dashed border-gray-200 px-3 py-2 text-xs text-gray-500 dark:border-gray-700">
          Embedded Signup: define{" "}
          <code className="text-[10px]">NEXT_PUBLIC_META_APP_ID</code> +{" "}
          <code className="text-[10px]">NEXT_PUBLIC_META_EMBEDDED_CONFIG_ID</code>{" "}
          y <code className="text-[10px]">META_APP_SECRET</code> en el servidor.
        </p>
      ) : null}

      {org ? (
        <OutboxRedrivePanel
          pendingCount={outboxPending}
          canManage={canManage}
        />
      ) : null}

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center dark:border-gray-700 dark:bg-white/[0.03]">
          <p className="text-lg font-medium text-gray-800 dark:text-white/90">
            Aún no hay canales
          </p>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Usa Embedded Signup (Meta Cloud) o añade un canal Evolution BYO y
            apunta su webhook a nucleoflow.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          {list.map((ch) => (
            <article
              key={ch.id}
              className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
            >
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#25D366]/15">
                <WhatsAppIcon size={24} alt="" />
              </div>
              <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                {ch.name}
              </h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {ch.phone_e164 ?? "Sin número aún"}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4 dark:border-gray-800">
                <span className="rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-700 dark:bg-white/5 dark:text-gray-300">
                  {statusLabel(ch.status)}
                </span>
                <span className="truncate text-xs text-gray-400">
                  {typeLabel(ch.type)}
                  {ch.phone_number_id ? ` · ${ch.phone_number_id}` : ""}
                </span>
              </div>

              {ch.type === "whatsapp_cloud" ? (
                <ConfigureCloudForm
                  channelId={ch.id}
                  channelName={ch.name}
                  webhookUrl={`${apiBase}/api/v1/webhooks/whatsapp`}
                  phoneNumberId={ch.phone_number_id}
                  phoneE164={ch.phone_e164}
                  wabaId={ch.waba_id}
                  embedded={embedded}
                />
              ) : null}

              {ch.type === "whatsapp_evolution" ? (
                <ConfigureEvolutionForm
                  channelId={ch.id}
                  channelName={ch.name}
                  webhookUrl={`${apiBase}/api/v1/webhooks/evolution/${ch.id}`}
                />
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
