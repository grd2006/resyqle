import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";

async function AuthenticatedAppFrame({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect("/login");
  }

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) {
    redirect("/onboarding");
  }

  return (
    <AppShell
      ctx={{
        userId: ctx.userId,
        userName: ctx.profile?.full_name || user.email?.split("@")[0] || "User",
        userEmail: ctx.email,
        businessName: ctx.business.name,
        industry: ctx.business.industry,
        isProducer: ctx.business.is_producer,
        isBuyer: ctx.business.is_buyer,
        memberRole: ctx.membership.role,
        isPublished: ctx.business.is_published,
      }}
    >
      {children}
    </AppShell>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-background">
      <div className="hidden lg:block lg:w-64 bg-sidebar" />
      <div className="flex-1 p-6 space-y-6">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthenticatedAppFrame>{children}</AuthenticatedAppFrame>
    </Suspense>
  );
}
