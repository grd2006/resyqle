import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ComparisonClient,
  type ComparisonRecommendationOption,
} from "@/features/procurement/comparison-client";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import {
  PUBLIC_BUSINESS_EMBED,
  WASTE_LISTING_COLUMNS,
  type MarketplaceListing,
} from "@/lib/db/marketplace";
import { getRecentRecommendations } from "@/lib/db/intelligence";
import { createClient } from "@/lib/supabase/server";
import type { ResourceCandidate, SubstitutionAlternative } from "@/lib/ai/schemas";

export const metadata: Metadata = {
  title: "Material Comparison",
};

async function ComparisonContent({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; rec?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/procurement/comparison");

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
          to compare materials side by side.
        </AlertDescription>
      </Alert>
    );
  }

  const supabase = await createClient();
  const [listingsRes, subRows, resRows] = await Promise.all([
    supabase
      .from("waste_listings")
      .select(`${WASTE_LISTING_COLUMNS}, ${PUBLIC_BUSINESS_EMBED}`)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(60),
    getRecentRecommendations(ctx.business.id, "material_substitution", 20),
    getRecentRecommendations(ctx.business.id, "resource_discovery", 20),
  ]);

  const rawListings = (listingsRes.data ?? []) as unknown as MarketplaceListing[];
  const listingOptions = rawListings
    .filter((l) => !l.business || l.business.is_published || l.business_id === ctx.business.id)
    .map((l) => ({
      id: l.id,
      businessId: l.business_id,
      businessName: l.business?.name ?? "Published Producer",
      title: l.title,
      materialName: l.material_name,
      materialCategory: l.material_category,
      unit: l.unit,
      pricePerUnit: l.price_per_unit,
      currency: l.currency,
      minimumOrderQuantity: l.minimum_order_quantity,
      unreservedQuantity:
        typeof l.unreserved_quantity === "number"
          ? l.unreserved_quantity
          : Math.max(0, l.available_quantity - l.reserved_quantity),
      isOwnListing: l.business_id === ctx.business.id,
    }));

  const recommendations: ComparisonRecommendationOption[] = [
    ...subRows.map((row) => {
      const p = row.payload as unknown as Partial<SubstitutionAlternative>;
      return {
        id: row.id,
        sourceType: "material_substitution" as const,
        materialName: p.alternativeMaterial ?? "Alternative material",
        category: p.suggestedCategory ?? "Not provided",
        functionalSummary: p.functionalSimilarities?.join(" · ") ?? "Not provided",
        differences: p.importantDifferences?.join(" · ") ?? "Not provided",
        suitableApplications: p.suitableApplications?.join(" · ") ?? "Not provided",
        unsuitableApplications:
          p.unsuitableApplications?.join(" · ") ?? "Not provided",
        processingRequirements:
          p.requiredProcessing?.join(" · ") ?? "Requires testing",
        limitationsOrCondition: p.wasteSourceNotes ?? "Unknown",
        tradeOffs: p.tradeOffs?.join(" · ") ?? "Not provided",
        testingRequirements:
          p.testingRequirements?.join(" · ") ?? "Requires testing",
        safetyNotes: "Verify suitability before production use.",
      };
    }),
    ...resRows.map((row) => {
      const p = row.payload as unknown as Partial<ResourceCandidate>;
      return {
        id: row.id,
        sourceType: "resource_discovery" as const,
        materialName: p.materialName ?? "Candidate resource",
        category: p.suggestedCategory ?? "Not provided",
        functionalSummary:
          p.applicationFit ?? p.functionalProperties?.join(" · ") ?? "Not provided",
        differences: "Not provided",
        suitableApplications: p.applicationFit ?? "Not provided",
        unsuitableApplications: "Not provided",
        processingRequirements:
          p.processingRequirements?.join(" · ") ?? "Requires testing",
        limitationsOrCondition:
          p.compatibilityLimitations?.join(" · ") ?? "Unknown",
        tradeOffs: "Not provided",
        testingRequirements:
          p.testingAndVerification?.join(" · ") ?? "Requires testing",
        safetyNotes:
          p.safetyConsiderations?.join(" · ") ?? "Requires verification",
      };
    }),
  ];

  const validListingId =
    params.listing &&
    /^[0-9a-f-]{36}$/i.test(params.listing) &&
    listingOptions.some((l) => l.id === params.listing)
      ? params.listing
      : undefined;

  const validRecId =
    params.rec &&
    /^[0-9a-f-]{36}$/i.test(params.rec) &&
    recommendations.some((r) => r.id === params.rec)
      ? params.rec
      : undefined;

  return (
    <ComparisonClient
      listings={listingOptions}
      recommendations={recommendations}
      initialListingId={validListingId}
      initialRecId={validRecId}
    />
  );
}

export default function MaterialComparisonPage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; rec?: string }>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Side-by-Side Material Comparison"
        description="Compare an original material against up to three alternatives across technical suitability, live supply, MOQ eligibility, and landed cost."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <ComparisonContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
