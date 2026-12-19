import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env/public";
import type { Database } from "@/types/database.types";

/**
 * Creates a request-scoped Supabase client for Server Components,
 * Server Actions, and Route Handlers.
 *
 * Always preserves the caller's auth cookies and enforces PostgreSQL RLS.
 * Never share an instance across requests.
 */
export async function createClient() {
  if (typeof window !== "undefined") {
    throw new Error(
      "src/lib/supabase/server.ts is server-only and must not be imported in client components."
    );
  }

  const env = getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // `setAll` can be invoked during Server Component rendering where
            // cookie mutation is disallowed. Session cookie refresh is handled
            // in `src/proxy.ts`.
          }
        },
      },
    }
  );
}
