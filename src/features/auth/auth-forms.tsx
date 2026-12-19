"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MailCheck,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FieldError } from "@/components/shared/form-error";
import { evaluatePasswordRules } from "@/lib/validation/auth";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resendVerificationAction,
  resetPasswordAction,
  type AuthActionState,
} from "./actions";

const initialState: AuthActionState = { status: "idle" };

function PasswordChecklist({ password }: { password: string }) {
  const rules = evaluatePasswordRules(password);
  const items = [
    { ok: rules.minLength, label: "At least 8 characters" },
    { ok: rules.hasLower, label: "One lowercase letter" },
    { ok: rules.hasUpper, label: "One uppercase letter" },
    { ok: rules.hasNumber, label: "One number" },
  ];

  return (
    <ul
      aria-label="Password requirements"
      className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs"
    >
      {items.map((item) => (
        <li
          key={item.label}
          className={
            item.ok
              ? "flex items-center gap-1.5 text-success"
              : "flex items-center gap-1.5 text-muted-foreground"
          }
        >
          <Check
            className={
              item.ok ? "size-3.5 shrink-0 opacity-100" : "size-3.5 shrink-0 opacity-35"
            }
          />
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

export function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath?: string;
  initialError?: string;
}) {
  const [state, action, isPending] = useActionState(loginAction, initialState);
  const alertMessage = state.status === "error" ? state.message : initialError;

  return (
    <form action={action} className="space-y-4" noValidate>
      {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}

      {alertMessage ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{alertMessage}</AlertDescription>
        </Alert>
      ) : null}

      {state.pendingEmail ? (
        <div className="rounded-lg border border-border bg-surface-soft px-3.5 py-2.5 text-xs text-forest">
          Need a new link?{" "}
          <Link
            href={`/verify-email?email=${encodeURIComponent(state.pendingEmail)}`}
            className="font-semibold text-primary underline underline-offset-4"
          >
            Resend verification email
          </Link>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="login-email">Work email</Label>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
          aria-describedby={
            state.fieldErrors?.email ? "login-email-err" : undefined
          }
        />
        <FieldError id="login-email-err" message={state.fieldErrors?.email} />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="login-password">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          id="login-password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby={
            state.fieldErrors?.password ? "login-password-err" : undefined
          }
        />
        <FieldError
          id="login-password-err"
          message={state.fieldErrors?.password}
        />
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="animate-spin" />
            Signing in...
          </>
        ) : (
          "Sign in"
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        New to Resyqle?{" "}
        <Link
          href="/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create a business account
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, isPending] = useActionState(
    registerAction,
    initialState
  );
  const [passwordValue, setPasswordValue] = React.useState("");

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="reg-full-name">Full name</Label>
        <Input
          id="reg-full-name"
          name="fullName"
          type="text"
          autoComplete="name"
          placeholder="Priya Nair"
          required
          aria-invalid={Boolean(state.fieldErrors?.fullName)}
          aria-describedby={
            state.fieldErrors?.fullName ? "reg-name-err" : undefined
          }
        />
        <FieldError id="reg-name-err" message={state.fieldErrors?.fullName} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-email">Work email</Label>
        <Input
          id="reg-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
          aria-describedby={
            state.fieldErrors?.email ? "reg-email-err" : undefined
          }
        />
        <FieldError id="reg-email-err" message={state.fieldErrors?.email} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-password">Password</Label>
        <PasswordInput
          id="reg-password"
          name="password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={passwordValue}
          onChange={(e) => setPasswordValue(e.target.value)}
          required
          aria-invalid={Boolean(state.fieldErrors?.password)}
          aria-describedby={
            state.fieldErrors?.password ? "reg-password-err" : undefined
          }
        />
        <PasswordChecklist password={passwordValue} />
        <FieldError
          id="reg-password-err"
          message={state.fieldErrors?.password}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reg-confirm">Confirm password</Label>
        <PasswordInput
          id="reg-confirm"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your password"
          required
          aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
          aria-describedby={
            state.fieldErrors?.confirmPassword ? "reg-confirm-err" : undefined
          }
        />
        <FieldError
          id="reg-confirm-err"
          message={state.fieldErrors?.confirmPassword}
        />
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="animate-spin" />
            Creating account...
          </>
        ) : (
          "Create account"
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm({
  initialError,
}: {
  initialError?: string;
}) {
  const [state, action, isPending] = useActionState(
    forgotPasswordAction,
    initialState
  );

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : initialError ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{initialError}</AlertDescription>
        </Alert>
      ) : null}

      {state.status === "success" && state.message ? (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="forgot-email">Work email</Label>
        <Input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
          aria-describedby={
            state.fieldErrors?.email ? "forgot-email-err" : undefined
          }
        />
        <FieldError id="forgot-email-err" message={state.fieldErrors?.email} />
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="animate-spin" />
            Sending reset link...
          </>
        ) : (
          "Send reset link"
        )}
      </Button>

      <p className="pt-2 text-center text-sm text-muted-foreground">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, isPending] = useActionState(
    resetPasswordAction,
    initialState
  );
  const [passwordValue, setPasswordValue] = React.useState("");

  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <Alert variant="success">
          <CheckCircle2 />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
        <Button
          className="w-full"
          size="lg"
          nativeButton={false}
          render={<Link href="/dashboard" />}
        >
          Continue to Resyqle
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="reset-password">New password</Label>
        <PasswordInput
          id="reset-password"
          name="password"
          autoComplete="new-password"
          placeholder="Create a new strong password"
          value={passwordValue}
          onChange={(e) => setPasswordValue(e.target.value)}
          required
          aria-invalid={Boolean(state.fieldErrors?.password)}
        />
        <PasswordChecklist password={passwordValue} />
        <FieldError message={state.fieldErrors?.password} />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="reset-confirm">Confirm new password</Label>
        <PasswordInput
          id="reset-confirm"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          required
          aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
        />
        <FieldError message={state.fieldErrors?.confirmPassword} />
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="animate-spin" />
            Updating password...
          </>
        ) : (
          "Update password"
        )}
      </Button>
    </form>
  );
}

export function ResendVerificationForm({
  defaultEmail,
  initialError,
}: {
  defaultEmail?: string;
  initialError?: string;
}) {
  const [state, action, isPending] = useActionState(
    resendVerificationAction,
    initialState
  );

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-soft p-4">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="text-sm leading-relaxed text-forest">
          <p className="font-medium">Confirm your email address</p>
          <p className="mt-1 text-ink-secondary">
            We require email verification before accessing your business
            workspace. Click the link sent to your inbox, then continue to
            onboarding.
          </p>
        </div>
      </div>

      {state.status === "error" && state.message ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : initialError ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{initialError}</AlertDescription>
        </Alert>
      ) : null}

      {state.status === "success" && state.message ? (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <form action={action} className="space-y-3" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="verify-email">Email address</Label>
          <Input
            id="verify-email"
            name="email"
            type="email"
            defaultValue={defaultEmail ?? ""}
            placeholder="you@company.com"
            required
          />
          <FieldError message={state.fieldErrors?.email} />
        </div>
        <Button
          type="submit"
          variant="secondary"
          className="w-full"
          disabled={isPending}
        >
          {isPending ? (
            <>
              <Loader2 className="animate-spin" />
              Sending link...
            </>
          ) : (
            "Resend verification email"
          )}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already verified?{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
