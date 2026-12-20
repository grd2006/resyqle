import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { DiscoveryClient } from "@/features/intelligence/discovery-client";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getMyRequirements } from "@/lib/db/marketplace";
import { getRecentRecommendations } from "@/lib/db/intelligence";
import type { ResourceCandidate, WasteSuggestion } from "@/lib/ai/schemas";

export const maxDuration = 60;

export const metadata: Metadata = {
  title: "AI Discovery",
};

async function DiscoveryContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/intelligence/discovery");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const [requirements, wasteRows, resourceRows] = await Promise.all([
    ctx.business.is_buyer
      ? getMyRequirements(ctx.business.id)
      : Promise.resolve([]),
    ctx.business.is_producer
      ? getRecentRecommendations(ctx.business.id, "waste_discovery", 18)
      : Promise.resolve([]),
    ctx.business.is_buyer
      ? getRecentRecommendations(ctx.business.id, "resource_discovery", 18)
      : Promise.resolve([]),
  ]);

  const rawMaterials = ctx.privateDetails?.raw_materials_used ?? [];
  const processes = ctx.privateDetails?.operational_processes ?? [];

  const initialMode: "waste" | "resources" =
    params.mode === "resources" && ctx.business.is_buyer
      ? "resources"
      : params.mode === "waste" && ctx.business.is_producer
        ? "waste"
        : ctx.business.is_producer
          ? "waste"
          : "resources";

  return (
    <DiscoveryClient
      isProducer={ctx.business.is_producer}
      isBuyer={ctx.business.is_buyer}
      initialMode={initialMode}
      businessContext={{
        industry: ctx.business.industry,
        businessType: ctx.business.business_type,
        description: ctx.business.description ?? "",
        rawMaterialsText: rawMaterials.join(", "),
        processesText: processes.join(", "),
      }}
      hasOperationalContext={rawMaterials.length > 0 || processes.length > 0}
      buyerRequirements={requirements.map((r) => ({
        id: r.id,
        title: r.title,
        requested_material: r.requested_material,
        intended_application: r.intended_application,
        description: r.description,
        required_quantity: r.required_quantity,
        unit: r.unit,
        target_price_per_unit: r.target_price_per_unit,
        currency: r.currency,
      }))}
      initialWasteHistory={wasteRows.map((row) => ({
        id: row.id,
        status: row.status,
        modelId: row.model_id,
        createdAt: row.created_at,
        suggestion: row.payload as unknown as WasteSuggestion,
        convertedListingId: row.converted_listing_id,
      }))}
      initialResourceHistory={resourceRows.map((row) => ({
        id: row.id,
        status: row.status,
        modelId: row.model_id,
        createdAt: row.created_at,
        candidate: row.payload as unknown as ResourceCandidate,
        convertedRequirementId: row.converted_requirement_id,
      }))}
    />
  );
}

export default function DiscoveryPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Discovery"
        description="Advisory AI discovery for overlooked producer waste streams and candidate buyer secondary resources."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <DiscoveryContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
