"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";

export type SuggestResult =
  | { ok: true; suggestion: string; source: "openai" | "knowledge" | "fallback" }
  | { ok: false; error: string };

function scoreDoc(query: string, title: string, body: string): number {
  const q = query.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  if (q.length === 0) return 0;
  const hay = `${title}\n${body}`.toLowerCase();
  let score = 0;
  for (const w of q) {
    if (hay.includes(w)) score += 1;
  }
  return score;
}

export async function suggestReplyAction(
  conversationId: string,
): Promise<SuggestResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();

  const { data: messages } = await supabase
    .from("messages")
    .select("direction, body, is_internal")
    .eq("organization_id", org.organizationId)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(12);

  const thread = (messages ?? [])
    .filter((m) => !m.is_internal)
    .reverse()
    .map((m) => ({
      role: m.direction === "inbound" ? "user" : "assistant",
      content: m.body ?? "",
    }))
    .filter((m) => m.content.trim());

  if (thread.length === 0) {
    return { ok: false, error: "No hay mensajes para sugerir." };
  }

  const lastUser =
    [...thread].reverse().find((m) => m.role === "user")?.content ?? "";

  const { data: assistant } = await supabase
    .from("assistants")
    .select("id, system_prompt, model, knowledge_base_id, enabled")
    .eq("organization_id", org.organizationId)
    .eq("enabled", true)
    .order("is_default", { ascending: false })
    .limit(1)
    .maybeSingle();

  let kbSnippets: string[] = [];
  if (assistant?.knowledge_base_id) {
    const { data: docs } = await supabase
      .from("knowledge_documents")
      .select("title, body")
      .eq("knowledge_base_id", assistant.knowledge_base_id)
      .eq("organization_id", org.organizationId)
      .eq("status", "ready")
      .limit(40);

    kbSnippets = (docs ?? [])
      .map((d) => ({
        score: scoreDoc(lastUser, d.title, d.body),
        text: `### ${d.title}\n${d.body.slice(0, 1200)}`,
      }))
      .filter((d) => d.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((d) => d.text);
  }

  const system =
    assistant?.system_prompt ??
    "Eres un asistente de atención al cliente por WhatsApp. Responde breve.";

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    try {
      const userContent = [
        kbSnippets.length
          ? `Conocimiento relevante:\n${kbSnippets.join("\n\n")}`
          : "Sin fragmentos de conocimiento.",
        "",
        "Historial:",
        ...thread.map((m) => `${m.role}: ${m.content}`),
        "",
        "Escribe SOLO la respuesta sugerida para el agente (sin prefijos).",
      ].join("\n");

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: assistant?.model || "gpt-4o-mini",
          temperature: 0.4,
          messages: [
            { role: "system", content: system },
            { role: "user", content: userContent },
          ],
        }),
      });

      const raw = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
        error?: { message?: string };
      };

      if (!res.ok) {
        return {
          ok: false,
          error: raw.error?.message ?? `OpenAI HTTP ${res.status}`,
        };
      }

      const suggestion = raw.choices?.[0]?.message?.content?.trim();
      if (!suggestion) return { ok: false, error: "OpenAI sin contenido." };

      await supabase.from("ai_usage").insert({
        organization_id: org.organizationId,
        assistant_id: assistant?.id ?? null,
        conversation_id: conversationId,
        tokens_in: raw.usage?.prompt_tokens ?? 0,
        tokens_out: raw.usage?.completion_tokens ?? 0,
      });

      return { ok: true, suggestion, source: "openai" };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Error OpenAI",
      };
    }
  }

  if (kbSnippets.length > 0) {
    const first = kbSnippets[0]!.replace(/^###\s*/, "").split("\n").slice(1).join(" ").trim();
    const suggestion = first.slice(0, 500) || "Gracias por tu mensaje. Te ayudamos enseguida.";
    return { ok: true, suggestion, source: "knowledge" };
  }

  return {
    ok: true,
    suggestion:
      "Gracias por escribirnos. ¿Puedes darnos un poco más de detalle para ayudarte mejor?",
    source: "fallback",
  };
}
