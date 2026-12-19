import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env/public";
import type { Database } from "@/types/database.types";

/**
 * Refreshes the authenticated Supabase session cookies on incoming requests.
 * Intended to be invoked by Next.js 16 `src/proxy.ts`.
 *
 * Forwards both rotated auth cookies and `@supabase/ssr` v0.12+ cache-control
 * headers so CDNs and reverse proxies never cache user-specific responses.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const env = getPublicEnv();

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });

          if (headers) {
            Object.entries(headers).forEach(([key, value]) => {
              supabaseResponse.headers.set(key, value);
            });
          }
        },
      },
    }
  );

  // Trigger token validation / refresh early via `getClaims()` rather than
  // trusting raw cookie state from `getSession()`.
  await supabase.auth.getClaims();

  return supabaseResponse;
}
