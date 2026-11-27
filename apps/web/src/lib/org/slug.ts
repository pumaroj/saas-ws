/** Simple URL-safe slug for organization names. */
export function slugifyOrgName(name: string): string {
  const base = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return base || "org";
}

export function uniqueSlug(name: string): string {
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${slugifyOrgName(name)}-${suffix}`;
}
