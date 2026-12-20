import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { NewExchangeRequestForm } from "@/features/exchanges/new-request-form";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import {
  getMyRequirements,
  getPublicListingDetail,
} from "@/lib/db/marketplace";

export const metadata: Metadata = {
  title: "Request Exchange",
};

async function NewExchangeContent({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; requirement?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/exchanges");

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
          to submit exchange requests.
        </AlertDescription>
      </Alert>
    );
  }

  if (!params.listing || !/^[0-9a-f-]{36}$/i.test(params.listing)) {
    return (
      <Alert variant="warning">
        <AlertDescription>
          Select an active supplier listing from the{" "}
          <Link
            href="/marketplace?view=supply"
            className="font-semibold underline underline-offset-4"
          >
            marketplace
          </Link>{" "}
          to submit an exchange request.
        </AlertDescription>
      </Alert>
    );
  }

  const [listing, requirements] = await Promise.all([
    getPublicListingDetail(params.listing),
    getMyRequirements(ctx.business.id),
  ]);

  if (!listing) {
    notFound();
  }

  if (listing.business_id === ctx.business.id) {
    return (
      <Alert variant="warning">
        <AlertDescription>
          You cannot submit an exchange request against your own business
          listing.
        </AlertDescription>
      </Alert>
    );
  }

  if (listing.status !== "active" || (listing.business && !listing.business.is_published)) {
    return (
      <Alert variant="warning">
        <AlertDescription>
          This listing is no longer active or published and cannot accept new
          exchange requests.
        </AlertDescription>
      </Alert>
    );
  }

  const unreserved =
    typeof listing.unreserved_quantity === "number"
      ? listing.unreserved_quantity
      : Math.max(0, listing.available_quantity - listing.reserved_quantity);

  const validReqId =
    params.requirement &&
    /^[0-9a-f-]{36}$/i.test(params.requirement) &&
    requirements.some((r) => r.id === params.requirement)
      ? params.requirement
      : undefined;

  return (
    <NewExchangeRequestForm
      listing={{
        id: listing.id,
        title: listing.title,
        materialName: listing.material_name,
        materialCategory: listing.material_category,
        description: listing.description,
        producerName: listing.business?.name ?? "Published Producer",
        producerIndustry: listing.business?.industry ?? "",
        location: [listing.city, listing.state_region, listing.country]
          .filter(Boolean)
          .join(", "),
        unit: listing.unit,
        pricePerUnit: listing.price_per_unit,
        currency: listing.currency,
        minimumOrderQuantity: listing.minimum_order_quantity,
        unreservedQuantity: unreserved,
      }}
      requirements={requirements.map((r) => ({
        id: r.id,
        title: r.title,
        requiredQuantity: r.required_quantity,
        unit: r.unit,
      }))}
      initialRequirementId={validReqId}
    />
  );
}

export default function NewExchangePage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; requirement?: string }>;
}) {
  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        nativeButton={false}
        render={<Link href="/marketplace?view=supply" />}
      >
        <ArrowLeft className="size-4" />
        Back to marketplace
      </Button>
      <PageHeader
        title="Request exchange"
        description="Submit a binding trade request for review. Inventory is only reserved once the producer accepts."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <NewExchangeContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
