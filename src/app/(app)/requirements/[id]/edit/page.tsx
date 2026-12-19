import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { RequirementForm } from "@/features/requirements/requirement-form";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getMyRequirementById } from "@/lib/db/marketplace";

export const metadata: Metadata = {
  title: "Edit Buyer Requirement",
};

async function EditRequirementContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?next=/requirements/${id}/edit`);

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  if (!ctx.business.is_buyer) {
    notFound();
  }

  const req = await getMyRequirementById(id, ctx.business.id);
  if (!req) {
    notFound();
  }

  const safeStatus: "draft" | "active" | "paused" =
    req.status === "active"
      ? "active"
      : req.status === "paused"
        ? "paused"
        : "draft";

  return (
    <RequirementForm
      mode="edit"
      requirementId={req.id}
      businessPublished={ctx.business.is_published}
      initialValues={{
        title: req.title,
        requestedMaterial: req.requested_material,
        materialCategory: req.material_category ?? "",
        intendedApplication: req.intended_application,
        description: req.description,
        requiredQuantity: String(req.required_quantity),
        unit: req.unit,
        targetPricePerUnit:
          req.target_price_per_unit !== null
            ? String(req.target_price_per_unit)
            : "",
        maxTotalBudget:
          req.max_total_budget !== null ? String(req.max_total_budget) : "",
        currency: req.currency,
        acceptableAlternativesText: req.acceptable_alternatives.join("\n"),
        city: req.city ?? "",
        stateRegion: req.state_region ?? "",
        country: req.country,
        maxDistanceKm:
          req.max_distance_km !== null ? String(req.max_distance_km) : "",
        status: safeStatus,
      }}
    />
  );
}

export default function EditRequirementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Edit buyer requirement"
        description="Update material specifications, required quantity, public budget, or publication status."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <EditRequirementContent params={params} />
      </Suspense>
    </div>
  );
}
