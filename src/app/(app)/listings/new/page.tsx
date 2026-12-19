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

export const metadata: Metadata = {
  title: "Create Waste Listing",
};

async function NewListingContent() {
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

  return (
    <ListingForm
      mode="create"
      businessPublished={ctx.business.is_published}
      initialValues={{
        title: "",
        materialName: "",
        materialCategory: "",
        description: "",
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
  );
}

export default function NewListingPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Create waste listing"
        description="Save privately as a draft or publish directly to the supply marketplace."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <NewListingContent />
      </Suspense>
    </div>
  );
}
