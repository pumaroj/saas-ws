"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type CsvImportResult =
  | {
      ok: true;
      created: number;
      updated: number;
      skipped: number;
      errors: string[];
    }
  | { ok: false; error: string };

const MAX_ROWS = 1000;

function normalizePhone(raw: string): string | null {
  let phone = raw.trim().replace(/[\s\-().]/g, "");
  if (!phone) return null;
  if (phone.startsWith("00")) phone = `+${phone.slice(2)}`;
  if (!phone.startsWith("+")) phone = `+${phone}`;
  // Basic E.164: + and 8–15 digits
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) return null;
  return phone;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Build CSV string for all org contacts. */
export async function exportContactsCsvAction(): Promise<
  { ok: true; csv: string; count: number } | { ok: false; error: string }
> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("contacts")
    .select("phone_e164, display_name, created_at")
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false })
    .limit(5000);

  if (error) return { ok: false, error: error.message };

  const lines = ["phone_e164,display_name"];
  for (const row of data ?? []) {
    lines.push(
      `${escapeCsv(row.phone_e164)},${escapeCsv(row.display_name ?? "")}`,
    );
  }

  return { ok: true, csv: `${lines.join("\n")}\n`, count: data?.length ?? 0 };
}

/**
 * Import CSV with headers phone_e164[,display_name].
 * Upserts on organization_id + phone_e164.
 */
export async function importContactsCsvAction(
  csvText: string,
): Promise<CsvImportResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role === "viewer") {
    return { ok: false, error: "Los viewers no pueden importar." };
  }

  const raw = csvText.replace(/^\uFEFF/, "").trim();
  if (!raw) return { ok: false, error: "CSV vacío." };

  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { ok: false, error: "Necesitas cabecera + al menos una fila." };
  }

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const phoneIdx = header.findIndex(
    (h) =>
      h === "phone_e164" ||
      h === "phone" ||
      h === "telefono" ||
      h === "teléfono" ||
      h === "mobile",
  );
  const nameIdx = header.findIndex(
    (h) =>
      h === "display_name" ||
      h === "name" ||
      h === "nombre" ||
      h === "full_name",
  );

  if (phoneIdx < 0) {
    return {
      ok: false,
      error: "Falta columna phone_e164 (o phone / telefono).",
    };
  }

  const dataLines = lines.slice(1);
  if (dataLines.length > MAX_ROWS) {
    return {
      ok: false,
      error: `Máximo ${MAX_ROWS} filas por importación.`,
    };
  }

  const supabase = await createClient();
  let created = 0;
  let updated = 0;
  let skipped = 0;
  const errors: string[] = [];
  const now = new Date().toISOString();

  // Dedupe by phone within file (last wins)
  const byPhone = new Map<string, string | null>();
  dataLines.forEach((line, i) => {
    const cols = parseCsvLine(line);
    const phoneRaw = cols[phoneIdx] ?? "";
    const phone = normalizePhone(phoneRaw);
    if (!phone) {
      skipped += 1;
      if (errors.length < 10) {
        errors.push(`Fila ${i + 2}: teléfono inválido (${phoneRaw || "vacío"})`);
      }
      return;
    }
    const name =
      nameIdx >= 0 ? (cols[nameIdx] ?? "").trim() || null : null;
    byPhone.set(phone, name);
  });

  const phones = [...byPhone.keys()];
  if (!phones.length) {
    return {
      ok: true,
      created: 0,
      updated: 0,
      skipped,
      errors,
    };
  }

  const { data: existing } = await supabase
    .from("contacts")
    .select("id, phone_e164")
    .eq("organization_id", org.organizationId)
    .in("phone_e164", phones);

  const existingByPhone = new Map(
    (existing ?? []).map((c) => [c.phone_e164, c.id]),
  );

  const toInsert: {
    organization_id: string;
    phone_e164: string;
    display_name: string | null;
  }[] = [];
  const toUpdate: { id: string; display_name: string | null }[] = [];

  for (const [phone, name] of byPhone) {
    const id = existingByPhone.get(phone);
    if (id) {
      toUpdate.push({ id, display_name: name });
    } else {
      toInsert.push({
        organization_id: org.organizationId,
        phone_e164: phone,
        display_name: name,
      });
    }
  }

  // Batch insert
  const CHUNK = 100;
  for (let i = 0; i < toInsert.length; i += CHUNK) {
    const chunk = toInsert.slice(i, i + CHUNK);
    const { error } = await supabase.from("contacts").insert(chunk);
    if (error) {
      // Fallback row-by-row
      for (const row of chunk) {
        const { error: oneErr } = await supabase.from("contacts").upsert(row, {
          onConflict: "organization_id,phone_e164",
        });
        if (oneErr) {
          skipped += 1;
          if (errors.length < 10) errors.push(oneErr.message);
        } else {
          created += 1;
        }
      }
    } else {
      created += chunk.length;
    }
  }

  for (const row of toUpdate) {
    const { error } = await supabase
      .from("contacts")
      .update({ display_name: row.display_name, updated_at: now })
      .eq("id", row.id)
      .eq("organization_id", org.organizationId);
    if (error) {
      skipped += 1;
      if (errors.length < 10) errors.push(error.message);
    } else {
      updated += 1;
    }
  }

  revalidatePath("/contacts");
  return { ok: true, created, updated, skipped, errors };
}
