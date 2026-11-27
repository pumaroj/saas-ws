"use client";

import Button from "@/components/ui/button/Button";
import { completeEmbeddedSignupAction } from "@/lib/channels/embedded-signup";
import { useRouter } from "next/navigation";
import React, { useEffect, useRef, useState, useTransition } from "react";

type Props = {
  /** If set, updates this Cloud channel; otherwise creates one. */
  channelId?: string | null;
  appId: string;
  configId: string;
  graphVersion?: string;
};

type SessionPayload = {
  phoneNumberId: string;
  wabaId: string;
  businessId?: string;
};

declare global {
  interface Window {
    fbAsyncInit?: () => void;
    FB?: {
      init: (opts: Record<string, unknown>) => void;
      login: (
        cb: (response: {
          authResponse?: { code?: string };
          status?: string;
        }) => void,
        opts: Record<string, unknown>,
      ) => void;
    };
  }
}

function loadFacebookSdk(appId: string, graphVersion: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.FB) {
    window.FB.init({
      appId,
      autoLogAppEvents: true,
      xfbml: true,
      version: graphVersion,
    });
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB?.init({
        appId,
        autoLogAppEvents: true,
        xfbml: true,
        version: graphVersion,
      });
      resolve();
    };

    const existing = document.getElementById("facebook-jssdk");
    if (existing) return;

    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.onerror = () => reject(new Error("No se pudo cargar Facebook SDK"));
    document.body.appendChild(script);

    // If SDK already fired fbAsyncInit before we set it
    script.onload = () => {
      if (window.FB) {
        window.FB.init({
          appId,
          autoLogAppEvents: true,
          xfbml: true,
          version: graphVersion,
        });
        resolve();
      }
    };
  });
}

export function EmbeddedSignupButton({
  channelId,
  appId,
  configId,
  graphVersion = "v21.0",
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const sessionRef = useRef<SessionPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadFacebookSdk(appId, graphVersion)
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "SDK error");
        }
      });

    const onMessage = (event: MessageEvent) => {
      if (
        typeof event.origin !== "string" ||
        (!event.origin.endsWith("facebook.com") &&
          !event.origin.endsWith("facebook.net"))
      ) {
        return;
      }
      try {
        const data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (!data || data.type !== "WA_EMBEDDED_SIGNUP") return;
        if (data.event === "FINISH" || data.event === "FINISH_ONLY_WABA") {
          const payload = data.data ?? {};
          const phoneNumberId = String(
            payload.phone_number_id ?? payload.phoneNumberId ?? "",
          );
          const wabaId = String(payload.waba_id ?? payload.wabaId ?? "");
          const businessId = payload.business_id
            ? String(payload.business_id)
            : payload.businessId
              ? String(payload.businessId)
              : undefined;
          if (phoneNumberId && wabaId) {
            sessionRef.current = { phoneNumberId, wabaId, businessId };
          }
        } else if (data.event === "ERROR") {
          setError(
            String(data.data?.error_message ?? "Error en Embedded Signup"),
          );
        }
      } catch {
        // ignore non-JSON
      }
    };

    window.addEventListener("message", onMessage);
    return () => {
      cancelled = true;
      window.removeEventListener("message", onMessage);
    };
  }, [appId, graphVersion]);

  function launch() {
    setError(null);
    setInfo(null);
    if (!window.FB) {
      setError("Facebook SDK no listo. Recarga la página.");
      return;
    }

    window.FB.login(
      (response) => {
        const code = response.authResponse?.code;
        if (!code) {
          setError("Flujo cancelado o sin code de autorización.");
          return;
        }

        // Session info usually arrives just before/around FINISH; wait briefly.
        const tryComplete = (attempt: number) => {
          const session = sessionRef.current;
          if (!session) {
            if (attempt < 20) {
              window.setTimeout(() => tryComplete(attempt + 1), 250);
              return;
            }
            setError(
              "No llegó session info (waba/phone). Revisa extras.sessionInfoVersion en Meta.",
            );
            return;
          }

          startTransition(async () => {
            const result = await completeEmbeddedSignupAction({
              code,
              channelId,
              wabaId: session.wabaId,
              phoneNumberId: session.phoneNumberId,
              businessId: session.businessId,
            });
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setInfo(
              `Canal activo · WABA ${result.wabaId} · phone ${result.phoneNumberId}`,
            );
            router.refresh();
          });
        };

        tryComplete(0);
      },
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
          sessionInfoVersion: "3",
        },
      },
    );
  }

  return (
    <div className="mt-2 space-y-1.5">
      <Button
        size="sm"
        disabled={pending || !ready}
        onClick={launch}
      >
        {pending
          ? "Conectando…"
          : channelId
            ? "Embedded Signup (este canal)"
            : "Conectar con Meta (Embedded Signup)"}
      </Button>
      {!ready && !error ? (
        <p className="text-[11px] text-gray-400">Cargando Facebook SDK…</p>
      ) : null}
      {error ? (
        <p className="text-error-500 text-xs" role="alert">
          {error}
        </p>
      ) : null}
      {info ? <p className="text-xs text-success-600">{info}</p> : null}
    </div>
  );
}
