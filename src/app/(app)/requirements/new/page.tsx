import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { RequirementForm } from "@/features/requirements/requirement-form";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";

export const metadata: Metadata = {
  title: "Post Buyer Requirement",
};

async function NewRequirementContent() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/requirements/new");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  if (!ctx.business.is_buyer) {
    return (
      <Alert variant="warning">
        <AlertDescription>
          Enable Resource Buyer capability in{" "}
          <Link
            href="/settings/business"
            className="font-semibold underline underline-offset-4"
          >
            Business Settings
          </Link>{" "}
          to post procurement requirements.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <RequirementForm
      mode="create"
      businessPublished={ctx.business.is_published}
      initialValues={{
        title: "",
        requestedMaterial: "",
        materialCategory: "",
        intendedApplication: "",
        description: "",
        requiredQuantity: "",
        unit: "kg",
        targetPricePerUnit: "",
        maxTotalBudget: "",
        currency: "USD",
        acceptableAlternativesText: "",
        city: ctx.business.city ?? "",
        stateRegion: ctx.business.state_region ?? "",
        country: ctx.business.country,
        maxDistanceKm: "",
        status: "draft",
      }}
    />
  );
}

export default function NewRequirementPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Post buyer requirement"
        description="Save privately as a draft or publish to the reverse marketplace so suppliers can respond."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <NewRequirementContent />
      </Suspense>
    </div>
  );
}
