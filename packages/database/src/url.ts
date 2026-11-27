/**
 * Encode user/password in a Postgres URI so special chars (?, #, [, ], etc.) work.
 * Idempotent enough for typical Supabase pooler URLs.
 */
export function encodeDatabaseUrl(raw: string): string {
  const match = raw.match(/^(postgres(?:ql)?:\/\/)([^:/?#]+):([^@]+)@(.+)$/i);
  if (!match) return raw;

  const [, protocol, user, password, rest] = match;
  return `${protocol}${encodeURIComponent(decodeURIComponentSafe(user))}:${encodeURIComponent(decodeURIComponentSafe(password))}@${rest}`;
}

function decodeURIComponentSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
