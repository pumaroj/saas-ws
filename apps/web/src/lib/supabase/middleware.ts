import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PREFIXES = [
  "/signin",
  "/signup",
  "/reset-password",
  "/two-step-verification",
];

/** Product surfaces only — TailAdmin demo pages redirect away. */
const PRODUCT_PREFIXES = [
  "/",
  "/conversations",
  "/contacts",
  "/analytics",
  "/channels",
  "/templates",
  "/campaigns",
  "/assistants",
  "/knowledge",
  "/automations",
  "/settings",
  "/onboarding",
  "/api",
];

function isProductPath(path: string): boolean {
  if (path === "/") return true;
  // Meta / public API webhooks must not require a logged-in browser session
  if (path === "/api" || path.startsWith("/api/")) return true;
  return PRODUCT_PREFIXES.some(
    (p) => p !== "/" && (path === p || path.startsWith(`${p}/`)),
  );
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
  // Prefer legacy anon JWT for Auth reliability
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    "";

  if (!url || !key) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PREFIXES.some(
    (p) => path === p || path.startsWith(`${p}/`),
  );
  const isOnboarding = path === "/onboarding" || path.startsWith("/onboarding/");

  // Webhooks / API routes: no auth redirect (Meta cannot follow cookies)
  const isApi = path === "/api" || path.startsWith("/api/");

  if (!user && !isPublic && !isApi) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/signin";
    redirectUrl.searchParams.set("next", path);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && (path === "/signin" || path === "/signup")) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/conversations";
    return NextResponse.redirect(redirectUrl);
  }

  if (user && !isPublic) {
    const { data: membership } = await supabase
      .from("organization_members")
      .select("organization_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();

    const hasOrg = Boolean(membership?.organization_id);

    if (!hasOrg && !isOnboarding) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/onboarding";
      return NextResponse.redirect(redirectUrl);
    }

    if (hasOrg && isOnboarding) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/conversations";
      return NextResponse.redirect(redirectUrl);
    }

    // Block TailAdmin demo routes (ecommerce, AI generators, ui-elements, …)
    if (hasOrg && !isOnboarding && !isProductPath(path)) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/conversations";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return supabaseResponse;
}
