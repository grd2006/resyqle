import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env/public";
import { getSupabaseAdminEnv } from "@/lib/env/server";
import type { Database } from "@/types/database.types";

/**
 * Creates a privileged server-only Supabase client using the service role key.
 *
 * SECURITY:
 * - Bypasses Row Level Security (RLS). Never use for ordinary user requests.
 * - Never import into Client Components or expose to browser bundles.
 * - Does not persist or refresh user sessions.
 * - Reserved exclusively for explicitly justified privileged backend tasks.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error(
      "src/lib/supabase/admin.ts is server-only and must never be used in a browser environment."
    );
  }

  const publicEnv = getPublicEnv();
  const adminEnv = getSupabaseAdminEnv();

  return createClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    adminEnv.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    }
  );
}
