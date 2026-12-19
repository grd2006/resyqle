import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ListingForm } from "@/features/listings/listing-form";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getMyListingById } from "@/lib/db/marketplace";

export const metadata: Metadata = {
  title: "Edit Waste Listing",
};

async function EditListingContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?next=/listings/${id}/edit`);

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  if (!ctx.business.is_producer) {
    notFound();
  }

  const listing = await getMyListingById(id, ctx.business.id);
  if (!listing) {
    notFound();
  }

  const safeStatus: "draft" | "active" | "paused" =
    listing.status === "active"
      ? "active"
      : listing.status === "paused"
        ? "paused"
        : "draft";

  return (
    <ListingForm
      mode="edit"
      listingId={listing.id}
      reservedQuantity={listing.reserved_quantity}
      businessPublished={ctx.business.is_published}
      initialValues={{
        title: listing.title,
        materialName: listing.material_name,
        materialCategory: listing.material_category,
        description: listing.description,
        unit: listing.unit,
        availableQuantity: String(listing.available_quantity),
        minimumOrderQuantity: String(listing.minimum_order_quantity),
        estimatedGenerationQuantity:
          listing.estimated_generation_quantity !== null
            ? String(listing.estimated_generation_quantity)
            : "",
        generationFrequency: listing.generation_frequency ?? "",
        pricePerUnit: String(listing.price_per_unit),
        currency: listing.currency,
        city: listing.city ?? "",
        stateRegion: listing.state_region ?? "",
        country: listing.country,
        status: safeStatus,
      }}
    />
  );
}

export default function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Edit waste listing"
        description="Update material details, available stock, MOQ, pricing, or publication status."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <EditListingContent params={params} />
      </Suspense>
    </div>
  );
}
