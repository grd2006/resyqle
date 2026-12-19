import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/features/auth/auth-shell";
import { ForgotPasswordForm } from "@/features/auth/auth-forms";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Forgot Password",
};

async function ForgotContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return <ForgotPasswordForm initialError={params.error?.slice(0, 240)} />;
}

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your work email and we will send instructions to set a new password."
    >
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <ForgotContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
