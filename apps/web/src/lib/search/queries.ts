"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";

export type SearchHit =
  | {
      kind: "contact";
      id: string;
      title: string;
      subtitle: string;
      href: string;
    }
  | {
      kind: "conversation";
      id: string;
      title: string;
      subtitle: string;
      href: string;
      status: string;
    };

export type SearchResult = {
  query: string;
  contacts: SearchHit[];
  conversations: SearchHit[];
};

function sanitizeQuery(raw: string): string {
  return raw
    .trim()
    .replace(/[%_,.()]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 64);
}

function contactLabel(c: {
  display_name: string | null;
  phone_e164: string;
}): string {
  return c.display_name?.trim() || c.phone_e164 || "Conversación";
}

export async function searchInbox(query: string): Promise<SearchResult> {
  const q = sanitizeQuery(query);
  const empty: SearchResult = { query: q, contacts: [], conversations: [] };
  if (q.length < 2) return empty;

  const org = await getCurrentOrg();
  if (!org) return empty;

  const supabase = await createClient();
  const orgId = org.organizationId;
  // Spaces → % so "ana lopez" matches "Ana López"
  const fuzzy = q.replace(/\s+/g, "%");
  const pattern = `%${fuzzy}%`;
  const digits = q.replace(/\D/g, "");

  const contactFilter =
    digits.length >= 3
      ? `display_name.ilike."${pattern}",phone_e164.ilike."${pattern}",phone_e164.ilike."%${digits}%"`
      : `display_name.ilike."${pattern}",phone_e164.ilike."${pattern}"`;

  const [{ data: contacts }, { data: byPreview }] = await Promise.all([
    supabase
      .from("contacts")
      .select("id, display_name, phone_e164")
      .eq("organization_id", orgId)
      .or(contactFilter)
      .order("updated_at", { ascending: false })
      .limit(8),
    supabase
      .from("conversations")
      .select(
        `
        id,
        status,
        last_message_preview,
        last_message_at,
        contacts ( display_name, phone_e164 )
      `,
      )
      .eq("organization_id", orgId)
      .ilike("last_message_preview", pattern)
      .order("last_message_at", { ascending: false })
      .limit(8),
  ]);

  const contactIds = (contacts ?? []).map((c) => c.id);
  const convMap = new Map<string, SearchHit>();

  for (const row of byPreview ?? []) {
    const contactRaw = row.contacts as
      | { display_name: string | null; phone_e164: string }
      | { display_name: string | null; phone_e164: string }[]
      | null;
    const contact = Array.isArray(contactRaw) ? contactRaw[0] : contactRaw;
    convMap.set(row.id, {
      kind: "conversation",
      id: row.id,
      title: contact ? contactLabel(contact) : "Conversación",
      subtitle: row.last_message_preview?.slice(0, 100) || row.status,
      href: `/conversations?c=${row.id}`,
      status: row.status,
    });
  }

  const firstConvByContact = new Map<string, string>();
  if (contactIds.length) {
    const { data: byContact } = await supabase
      .from("conversations")
      .select(
        `
        id,
        status,
        last_message_preview,
        contact_id,
        contacts ( display_name, phone_e164 )
      `,
      )
      .eq("organization_id", orgId)
      .in("contact_id", contactIds)
      .order("last_message_at", { ascending: false })
      .limit(16);

    for (const row of byContact ?? []) {
      if (!firstConvByContact.has(row.contact_id)) {
        firstConvByContact.set(row.contact_id, row.id);
      }
      if (convMap.has(row.id)) continue;
      const contactRaw = row.contacts as
        | { display_name: string | null; phone_e164: string }
        | { display_name: string | null; phone_e164: string }[]
        | null;
      const contact = Array.isArray(contactRaw) ? contactRaw[0] : contactRaw;
      convMap.set(row.id, {
        kind: "conversation",
        id: row.id,
        title: contact ? contactLabel(contact) : "Conversación",
        subtitle: row.last_message_preview?.slice(0, 100) || row.status,
        href: `/conversations?c=${row.id}`,
        status: row.status,
      });
    }
  }

  const contactHits: SearchHit[] = (contacts ?? []).map((c) => {
    const convId = firstConvByContact.get(c.id);
    return {
      kind: "contact" as const,
      id: c.id,
      title: c.display_name?.trim() || c.phone_e164,
      subtitle: c.display_name ? c.phone_e164 : "Contacto",
      href: convId ? `/conversations?c=${convId}` : "/contacts",
    };
  });

  return {
    query: q,
    contacts: contactHits,
    conversations: [...convMap.values()].slice(0, 8),
  };
}
