import "server-only";
import { z } from "zod";

function assertServerRuntime(moduleName: string): void {
  if (typeof window !== "undefined") {
    throw new Error(
      `${moduleName} is server-only and must never be imported or executed in a browser environment.`
    );
  }
}

const supabaseAdminEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z
    .string()
    .trim()
    .min(1, "SUPABASE_SERVICE_ROLE_KEY is required for privileged operations."),
});

const geminiEnvSchema = z.object({
  GEMINI_API_KEY: z
    .string()
    .trim()
    .min(1, "GEMINI_API_KEY is required for AI operations."),
  GEMINI_MODEL: z.string().trim().min(1).optional(),
  GEMINI_EMBEDDING_MODEL: z.string().trim().min(1).optional(),
  GEMINI_EMBEDDING_DIMENSIONS: z.coerce
    .number()
    .int()
    .positive()
    .default(768),
  GEMINI_FALLBACK_MODEL: z.string().trim().min(1).optional(),
});

export type SupabaseAdminEnv = z.infer<typeof supabaseAdminEnvSchema>;
export type GeminiEnv = z.infer<typeof geminiEnvSchema>;

/**
 * Returns validated privileged Supabase server credentials.
 * Never call this for ordinary authenticated user operations.
 */
export function getSupabaseAdminEnv(): SupabaseAdminEnv {
  assertServerRuntime("src/lib/env/server.ts (getSupabaseAdminEnv)");

  const parsed = supabaseAdminEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(
      `Invalid privileged Supabase environment configuration: ${issues}`
    );
  }

  return parsed.data;
}

/**
 * Returns validated Gemini configuration for future AI pipelines (Phase 5).
 * Deliberately decoupled from database and build paths so missing Gemini
 * credentials never block unrelated operations.
 */
export function getGeminiEnv(): GeminiEnv {
  assertServerRuntime("src/lib/env/server.ts (getGeminiEnv)");

  const parsed = geminiEnvSchema.safeParse({
    GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
    GEMINI_MODEL: process.env.GEMINI_MODEL || undefined,
    GEMINI_EMBEDDING_MODEL: process.env.GEMINI_EMBEDDING_MODEL || undefined,
    GEMINI_EMBEDDING_DIMENSIONS: process.env.GEMINI_EMBEDDING_DIMENSIONS || 768,
    GEMINI_FALLBACK_MODEL: process.env.GEMINI_FALLBACK_MODEL || undefined,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid Gemini environment configuration: ${issues}`);
  }

  return parsed.data;
}
