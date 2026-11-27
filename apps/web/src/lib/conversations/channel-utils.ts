/** Sync helpers — must NOT live in a "use server" file. */

export function isDeliverableChannel(type: string | undefined): boolean {
  return type === "whatsapp_evolution" || type === "whatsapp_cloud";
}

export function providerForChannel(type: string): string {
  if (type === "whatsapp_cloud") return "meta_whatsapp";
  if (type === "whatsapp_evolution") return "evolution";
  return type;
}
