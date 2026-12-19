"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPublicEnv } from "@/lib/env/public";
import { getUserBusinessMemberships } from "@/lib/db/queries";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  safeRedirectPath,
} from "@/lib/validation/auth";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  pendingEmail?: string;
}

function getSiteOrigin(): string {
  try {
    const env = getPublicEnv();
    return (env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
      /\/+$/,
      ""
    );
  } catch {
    return "http://localhost:3000";
  }
}

function extractFieldErrors(
  issues: { path: PropertyKey[]; message: string }[]
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const nextRaw = formData.get("next");
  const nextPath =
    typeof nextRaw === "string" ? safeRedirectPath(nextRaw, "") : "";

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    const msg = error?.message.toLowerCase() ?? "";
    if (msg.includes("email not confirmed")) {
      return {
        status: "error",
        message:
          "Please verify your email address before signing in. You can request a new verification link below.",
        pendingEmail: parsed.data.email,
      };
    }
    return {
      status: "error",
      message: "Invalid email or password. Please try again.",
    };
  }

  let destination = nextPath || "/dashboard";
  if (!nextPath || nextPath === "/dashboard") {
    try {
      const memberships = await getUserBusinessMemberships(data.user.id);
      destination = memberships.length > 0 ? "/dashboard" : "/onboarding";
    } catch {
      destination = "/onboarding";
    }
  }

  redirect(destination);
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please review your registration details.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const origin = getSiteOrigin();

  // Pass `full_name` in user metadata so the deployed `public.handle_new_user()`
  // trigger provisions `public.profiles` automatically without duplicate inserts.
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("rate limit") || msg.includes("too many")) {
      return {
        status: "error",
        message:
          "Too many attempts right now. Please wait a moment and try again.",
      };
    }
    if (msg.includes("already registered") || msg.includes("already exists")) {
      return {
        status: "error",
        message:
          "If this email is eligible, check your inbox or sign in with your existing password.",
      };
    }
    return {
      status: "error",
      message: "We could not create your account. Please check your details and try again.",
    };
  }

  // If Supabase returns an active session (email confirmation disabled), proceed directly.
  if (data.session) {
    redirect("/onboarding");
  }

  // Email confirmation enabled (`mailer_autoconfirm: false`): show verification screen.
  redirect(
    `/verify-email?email=${encodeURIComponent(parsed.data.email)}`
  );
}

export async function forgotPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
  };

  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please enter a valid email address.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const origin = getSiteOrigin();

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    }
  );

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("rate limit") || msg.includes("too many")) {
      return {
        status: "error",
        message:
          "Too many reset requests were sent recently. Please wait before trying again.",
      };
    }
  }

  // Non-enumerating response: never disclose whether the email is registered.
  return {
    status: "success",
    message:
      "If an account exists for that email address, we have sent a password reset link. Please check your inbox and spam folder.",
  };
}

export async function resetPasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };

  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check your new password requirements.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message:
        "Your recovery session has expired. Please request a new password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message:
        "Unable to update password. Please ensure your new password meets all requirements.",
    };
  }

  return {
    status: "success",
    message: "Your password has been updated. You can now continue to Resyqle.",
  };
}

export async function resendVerificationAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
  };

  const parsed = resendVerificationSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address to resend verification.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const origin = getSiteOrigin();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("rate limit") || msg.includes("security purposes") || msg.includes("too many")) {
      return {
        status: "error",
        message:
          "Please wait at least a minute before requesting another verification email.",
      };
    }
  }

  return {
    status: "success",
    message:
      "If that address has an unverified account, a fresh verification email has been sent.",
  };
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
