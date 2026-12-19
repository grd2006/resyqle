import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Skeleton } from "@/components/ui/skeleton";
import { OnboardingWizard } from "@/features/onboarding/onboarding-wizard";
import { logoutAction } from "@/features/auth/actions";
import {
  getAuthenticatedUser,
  getUserBusinessMemberships,
} from "@/lib/db/queries";

export const metadata: Metadata = {
  title: "Business Onboarding",
};

async function OnboardingGate() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login?next=/onboarding");
  }

  const memberships = await getUserBusinessMemberships(user.id);
  if (memberships.length > 0) {
    redirect("/dashboard");
  }

  return <OnboardingWizard userEmail={user.email ?? ""} />;
}

export default function OnboardingPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="inline-flex">
            <BrandMark />
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-secondary hover:text-foreground cursor-pointer"
            >
              <LogOut className="size-4" />
              Sign out
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-12">
        <div className="mb-8 text-center">
          <h1 className="font-heading text-3xl font-bold tracking-tight text-forest">
            Set up your business profile
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-ink-secondary">
            Tell Resyqle whether you produce industrial by-products, procure
            alternative resources, or both.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="mx-auto max-w-3xl space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-96 w-full rounded-2xl" />
            </div>
          }
        >
          <OnboardingGate />
        </Suspense>
      </main>
    </div>
  );
}
