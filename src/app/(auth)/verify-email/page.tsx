import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { ResendVerificationForm } from "@/features/auth/auth-forms";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Verify Email",
};

async function VerifyContent({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; error?: string }>;
}) {
  const params = await searchParams;
  return (
    <ResendVerificationForm
      defaultEmail={params.email?.slice(0, 254)}
      initialError={params.error?.slice(0, 240)}
    />
  );
}

export default function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; error?: string }>;
}) {
  return (
    <AuthShell
      title="Check your inbox"
      subtitle="Verify your work email address to activate your account and complete business onboarding."
    >
      <Suspense fallback={<Skeleton className="h-52 w-full" />}>
        <VerifyContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
