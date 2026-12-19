import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/validation/auth";
import { getUserBusinessMemberships } from "@/lib/db/queries";

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

/**
 * Handles Supabase Auth email confirmation and password recovery callbacks.
 * Supports both PKCE (`?code=...`) and token-hash (`?token_hash=...&type=...`)
 * confirmation links compatible with `@supabase/ssr`.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const typeParam = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next");

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        new URL(
          "/login?error=This%20confirmation%20or%20recovery%20link%20is%20invalid%20or%20has%20expired.",
          origin
        )
      );
    }
  } else if (tokenHash && typeParam && VALID_OTP_TYPES.has(typeParam)) {
    const { error } = await supabase.auth.verifyOtp({
      type: typeParam,
      token_hash: tokenHash,
    });
    if (error) {
      const target =
        typeParam === "recovery"
          ? "/forgot-password?error=This%20password%20reset%20link%20is%20invalid%20or%20has%20expired."
          : "/verify-email?error=This%20verification%20link%20is%20invalid%20or%20has%20expired.";
      return NextResponse.redirect(new URL(target, origin));
    }
  } else {
    return NextResponse.redirect(
      new URL(
        "/login?error=Missing%20authentication%20verification%20parameters.",
        origin
      )
    );
  }

  // Recovery links must always land on `/reset-password`.
  if (typeParam === "recovery" || nextParam === "/reset-password") {
    return NextResponse.redirect(new URL("/reset-password", origin));
  }

  // Determine authoritative post-confirmation destination from membership state.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", origin));
  }

  if (nextParam) {
    const safeNext = safeRedirectPath(nextParam, "/dashboard");
    return NextResponse.redirect(new URL(safeNext, origin));
  }

  try {
    const memberships = await getUserBusinessMemberships(user.id);
    const destination = memberships.length > 0 ? "/dashboard" : "/onboarding";
    return NextResponse.redirect(new URL(destination, origin));
  } catch {
    return NextResponse.redirect(new URL("/onboarding", origin));
  }
}
