import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { ListingForm } from "@/features/listings/listing-form";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getRecommendationById } from "@/lib/db/intelligence";
import type { WasteSuggestion } from "@/lib/ai/schemas";

export const metadata: Metadata = {
  title: "Create Waste Listing",
};

async function NewListingContent({
  searchParams,
}: {
  searchParams: Promise<{ fromRec?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/listings/new");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  if (!ctx.business.is_producer) {
    return (
      <Alert variant="warning">
        <AlertDescription>
          Enable Waste Producer capability in{" "}
          <Link
            href="/settings/business"
            className="font-semibold underline underline-offset-4"
          >
            Business Settings
          </Link>{" "}
          to create waste listings.
        </AlertDescription>
      </Alert>
    );
  }

  let prefillTitle = "";
  let prefillMaterial = "";
  let prefillCategory = "";
  let prefillDescription = "";
  let fromConfirmedRec = false;

  if (params.fromRec && /^[0-9a-f-]{36}$/i.test(params.fromRec)) {
    const rec = await getRecommendationById(ctx.business.id, params.fromRec);
    if (
      rec &&
      rec.recommendation_type === "waste_discovery" &&
      (rec.status === "confirmed" || rec.status === "converted")
    ) {
      const suggestion = rec.payload as unknown as Partial<WasteSuggestion>;
      if (suggestion.materialName) {
        prefillMaterial = suggestion.materialName;
        prefillTitle = suggestion.materialName;
      }
      if (suggestion.suggestedCategory) {
        prefillCategory = suggestion.suggestedCategory;
      }
      if (suggestion.suggestedListingDescription) {
        prefillDescription = suggestion.suggestedListingDescription;
      }
      fromConfirmedRec = true;
    }
  }

  return (
    <div className="space-y-4">
      {fromConfirmedRec ? (
        <Alert variant="info">
          <AlertDescription>
            Draft prefilled from your confirmed AI discovery suggestion. Review
            the description carefully and enter your actual on-hand stock,
            measurement unit, MOQ, and price before publishing.
          </AlertDescription>
        </Alert>
      ) : null}
      <ListingForm
        mode="create"
        businessPublished={ctx.business.is_published}
        initialValues={{
          title: prefillTitle,
          materialName: prefillMaterial,
          materialCategory: prefillCategory,
          description: prefillDescription,
          unit: "kg",
          availableQuantity: "",
          minimumOrderQuantity: "",
          estimatedGenerationQuantity: "",
          generationFrequency: "",
          pricePerUnit: "0",
          currency: "USD",
          city: ctx.business.city ?? "",
          stateRegion: ctx.business.state_region ?? "",
          country: ctx.business.country,
          status: "draft",
        }}
      />
    </div>
  );
}

export default function NewListingPage({
  searchParams,
}: {
  searchParams: Promise<{ fromRec?: string }>;
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Create waste listing"
        description="Save privately as a draft or publish directly to the supply marketplace."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <NewListingContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
