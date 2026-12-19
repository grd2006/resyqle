import { z } from "zod";

/**
 * Validates that a Supabase URL is the base project origin (e.g.
 * `https://<ref>.supabase.co` or `http://127.0.0.1:54321`), not a REST,
 * Auth, or Storage subpath such as `/rest/v1`.
 */
export const supabaseBaseUrlSchema = z
  .string()
  .trim()
  .min(1, "NEXT_PUBLIC_SUPABASE_URL is required.")
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "NEXT_PUBLIC_SUPABASE_URL must be a valid HTTP(S) URL." }
  )
  .refine(
    (value) => {
      try {
        const parsed = new URL(value);
        const path = parsed.pathname;
        return (
          (path === "/" || path === "") &&
          parsed.search === "" &&
          parsed.hash === ""
        );
      } catch {
        return false;
      }
    },
    {
      message:
        "NEXT_PUBLIC_SUPABASE_URL must be the base project URL without a path (e.g. not /rest/v1), query string, or hash.",
    }
  )
  .transform((value) => value.replace(/\/+$/, ""));

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z
    .string()
    .trim()
    .url("NEXT_PUBLIC_SITE_URL must be a valid URL.")
    .optional(),
  NEXT_PUBLIC_SUPABASE_URL: supabaseBaseUrlSchema,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .trim()
    .min(1, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required."),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cachedPublicEnv: PublicEnv | null = null;

/**
 * Returns validated public environment configuration safe for both client
 * and server bundles. Uses static `process.env.NEXT_PUBLIC_*` reads so
 * Next.js can inline values in browser bundles.
 */
export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) {
    return cachedPublicEnv;
  }

  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid public environment configuration: ${issues}`);
  }

  cachedPublicEnv = parsed.data;
  return cachedPublicEnv;
}
