import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { LoginForm } from "@/features/auth/auth-forms";
import { safeRedirectPath } from "@/lib/validation/auth";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Sign In",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = params.next ? safeRedirectPath(params.next, "/dashboard") : undefined;
  const initialError = params.error ? params.error.slice(0, 240) : undefined;
  return <LoginForm nextPath={nextPath} initialError={initialError} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <AuthShell
      title="Sign in to Resyqle"
      subtitle="Access your business profile, resource overview, and workspace settings."
    >
      <Suspense fallback={<Skeleton className="h-56 w-full" />}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
