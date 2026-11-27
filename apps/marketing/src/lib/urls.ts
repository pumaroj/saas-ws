/** Panel URL — set NEXT_PUBLIC_APP_URL / APP_URL; never hardcode ports. */
export function getAppUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
    process.env.APP_URL?.replace(/\/+$/, "") ||
    "http://localhost:3000"
  );
}
