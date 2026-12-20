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
import { getRecommendationById } from "@/lib/db/intelligence";
import type { ResourceCandidate, SubstitutionAlternative } from "@/lib/ai/schemas";

export const metadata: Metadata = {
  title: "Post Buyer Requirement",
};

async function NewRequirementContent({
  searchParams,
}: {
  searchParams: Promise<{ fromRec?: string }>;
}) {
  const params = await searchParams;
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

  let prefillTitle = "";
  let prefillMaterial = "";
  let prefillCategory = "";
  let prefillApp = "";
  let prefillDesc = "";
  let fromRecBanner = false;

  if (params.fromRec && /^[0-9a-f-]{36}$/i.test(params.fromRec)) {
    const rec = await getRecommendationById(ctx.business.id, params.fromRec);
    if (rec && rec.recommendation_type === "resource_discovery") {
      const cand = rec.payload as unknown as Partial<ResourceCandidate>;
      if (cand.materialName) {
        prefillMaterial = cand.materialName;
        prefillTitle = `Seeking ${cand.materialName}`;
      }
      if (cand.suggestedCategory) prefillCategory = cand.suggestedCategory;
      if (cand.applicationFit) prefillDesc = cand.applicationFit;
      fromRecBanner = true;
    } else if (rec && rec.recommendation_type === "material_substitution") {
      const alt = rec.payload as unknown as Partial<SubstitutionAlternative>;
      if (alt.alternativeMaterial) {
        prefillMaterial = alt.alternativeMaterial;
        prefillTitle = `Seeking ${alt.alternativeMaterial}`;
      }
      if (alt.suggestedCategory) prefillCategory = alt.suggestedCategory;
      if (alt.suitableApplications?.length) {
        prefillApp = alt.suitableApplications[0] ?? "";
      }
      if (alt.wasteSourceNotes) {
        prefillDesc = `${alt.wasteSourceNotes}${alt.testingRequirements?.length ? ` Verification needed: ${alt.testingRequirements.join("; ")}` : ""}`;
      }
      fromRecBanner = true;
    }
  }

  return (
    <div className="space-y-4">
      {fromRecBanner ? (
        <Alert variant="info">
          <AlertDescription>
            Draft prefilled from an advisory AI suggestion. Verify technical
            suitability and enter your actual required quantity, unit, and
            budget before publishing.
          </AlertDescription>
        </Alert>
      ) : null}
      <RequirementForm
        mode="create"
        businessPublished={ctx.business.is_published}
        initialValues={{
          title: prefillTitle,
          requestedMaterial: prefillMaterial,
          materialCategory: prefillCategory,
          intendedApplication: prefillApp,
          description: prefillDesc,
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
    </div>
  );
}

export default function NewRequirementPage({
  searchParams,
}: {
  searchParams: Promise<{ fromRec?: string }>;
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Post buyer requirement"
        description="Save privately as a draft or publish to the reverse marketplace so suppliers can respond."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <NewRequirementContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
