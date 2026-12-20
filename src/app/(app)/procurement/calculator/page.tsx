import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { CalculatorClient } from "@/features/procurement/calculator-client";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import {
  getMyRequirements,
  PUBLIC_BUSINESS_EMBED,
  WASTE_LISTING_COLUMNS,
  type MarketplaceListing,
} from "@/lib/db/marketplace";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Procurement Cost Calculator",
};

async function CalculatorContent({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; requirement?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/procurement/calculator");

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
          to use the Procurement Cost Calculator.
        </AlertDescription>
      </Alert>
    );
  }

  const supabase = await createClient();
  const [listingsRes, requirements] = await Promise.all([
    supabase
      .from("waste_listings")
      .select(`${WASTE_LISTING_COLUMNS}, ${PUBLIC_BUSINESS_EMBED}`)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(60),
    getMyRequirements(ctx.business.id),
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

  const reqOptions = requirements.map((r) => ({
    id: r.id,
    title: r.title,
    requestedMaterial: r.requested_material,
    intendedApplication: r.intended_application,
    requiredQuantity: r.required_quantity,
    unit: r.unit,
    currency: r.currency,
  }));

  // Validate preselected IDs server-side against authorized results only.
  const validListingId =
    params.listing &&
    /^[0-9a-f-]{36}$/i.test(params.listing) &&
    listingOptions.some((l) => l.id === params.listing)
      ? params.listing
      : undefined;

  const validRequirementId =
    params.requirement &&
    /^[0-9a-f-]{36}$/i.test(params.requirement) &&
    reqOptions.some((r) => r.id === params.requirement)
      ? params.requirement
      : undefined;

  return (
    <CalculatorClient
      listings={listingOptions}
      requirements={reqOptions}
      initialListingId={validListingId}
      initialRequirementId={validRequirementId}
    />
  );
}

export default function ProcurementCalculatorPage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; requirement?: string }>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Procurement Cost Calculator"
        description="Calculate yield-adjusted gross quantities, total landed costs, effective usable unit cost, and deterministic MOQ/stock eligibility."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <CalculatorContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
