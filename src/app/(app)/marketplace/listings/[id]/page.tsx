import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  Calculator,
  CalendarClock,
  Info,
  MapPin,
  Scale,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { ListingStatusBadge } from "@/features/marketplace/status-badge";
import { QuantityEligibilityChecker } from "@/features/marketplace/eligibility-checker";
import { ListingRowActions } from "@/features/listings/listing-row-actions";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getPublicListingDetail } from "@/lib/db/marketplace";
import {
  GENERATION_FREQUENCY_LABELS,
  formatMoney,
  formatQuantity,
} from "@/lib/validation/marketplace";

export const metadata: Metadata = {
  title: "Listing Details",
};

async function ListingDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?next=/marketplace/listings/${id}`);

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const listing = await getPublicListingDetail(id);
  if (!listing) {
    notFound();
  }

  const isOwner = listing.business_id === ctx.business.id;
  const canDelete =
    isOwner &&
    (ctx.membership.role === "owner" || ctx.membership.role === "admin");
  const unreserved =
    listing.unreserved_quantity ??
    Math.max(0, listing.available_quantity - listing.reserved_quantity);
  const location = [listing.city, listing.state_region, listing.country]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/marketplace?view=supply" />}
        >
          <ArrowLeft className="size-4" />
          Back to marketplace
        </Button>

        {isOwner ? (
          <ListingRowActions
            listingId={listing.id}
            title={listing.title}
            status={listing.status}
            reservedQuantity={listing.reserved_quantity}
            canDelete={canDelete}
            redirectAfterDelete
          />
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main details */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="soft">{listing.material_category}</Badge>
                <ListingStatusBadge status={listing.status} />
                {isOwner ? <Badge variant="neutral">Your listing</Badge> : null}
              </div>
              <CardTitle className="mt-2 font-heading text-2xl font-bold text-forest">
                {listing.title}
              </CardTitle>
              <CardDescription className="text-sm font-medium text-ink-secondary">
                {listing.material_name}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Material description
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {listing.description}
                </p>
              </div>

              {listing.estimated_generation_quantity !== null ? (
                <div className="rounded-xl border border-border bg-surface-secondary/60 p-4">
                  <div className="flex items-start gap-2.5">
                    <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div className="text-sm">
                      <p className="font-medium text-forest">
                        Informational future generation estimate
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                        Estimated{" "}
                        <span className="font-semibold tabular-nums">
                          {formatQuantity(
                            listing.estimated_generation_quantity,
                            listing.unit
                          )}
                        </span>
                        {listing.generation_frequency
                          ? ` (${GENERATION_FREQUENCY_LABELS[listing.generation_frequency].toLowerCase()})`
                          : ""}
                        . Future generation estimates are{" "}
                        <strong>never counted as currently available stock</strong>
                        .
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Deterministic Quantity Eligibility Check */}
          <Card>
            <CardHeader>
              <CardTitle>Check quantity eligibility</CardTitle>
              <CardDescription>
                Verify whether a desired quantity satisfies MOQ and currently
                unreserved stock using dimension-safe unit conversion.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <QuantityEligibilityChecker
                listingUnit={listing.unit}
                minimumOrderQuantity={listing.minimum_order_quantity}
                unreservedQuantity={unreserved}
              />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar summary */}
        <div className="space-y-5">
          <Card className="p-6">
            <p className="text-xs font-medium text-muted-foreground">
              Listed price
            </p>
            <p className="mt-1 font-heading text-3xl font-bold tabular-nums text-forest">
              {formatMoney(listing.price_per_unit, listing.currency)}
              <span className="text-sm font-normal text-muted-foreground">
                {" "}
                / {listing.unit}
              </span>
            </p>

            <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Unreserved stock</dt>
                <dd className="font-semibold tabular-nums text-forest">
                  {formatQuantity(unreserved, listing.unit)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Minimum order (MOQ)</dt>
                <dd className="font-medium tabular-nums text-foreground">
                  {formatQuantity(listing.minimum_order_quantity, listing.unit)}
                </dd>
              </div>
              {isOwner ? (
                <>
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">Total on hand</dt>
                    <dd className="tabular-nums text-ink-secondary">
                      {formatQuantity(listing.available_quantity, listing.unit)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">Reserved</dt>
                    <dd className="tabular-nums text-ink-secondary">
                      {formatQuantity(listing.reserved_quantity, listing.unit)}
                    </dd>
                  </div>
                </>
              ) : null}
              <div className="flex items-start justify-between gap-3">
                <dt className="text-muted-foreground">Public location</dt>
                <dd className="inline-flex items-center gap-1 text-right text-foreground">
                  <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                  <span>{location}</span>
                </dd>
              </div>
            </dl>

            {ctx.business.is_buyer ? (
              <div className="mt-5 space-y-2 border-t border-border pt-4">
                {!isOwner && listing.status === "active" ? (
                  <Button
                    size="sm"
                    className="w-full"
                    nativeButton={false}
                    render={<Link href={`/exchanges/new?listing=${listing.id}`} />}
                  >
                    <ArrowLeftRight className="size-3.5" />
                    Request exchange
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant={!isOwner && listing.status === "active" ? "outline" : "default"}
                  className="w-full"
                  nativeButton={false}
                  render={
                    <Link href={`/procurement/calculator?listing=${listing.id}`} />
                  }
                >
                  <Calculator className="size-3.5" />
                  Calculate procurement cost
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  nativeButton={false}
                  render={
                    <Link href={`/procurement/comparison?listing=${listing.id}`} />
                  }
                >
                  <Scale className="size-3.5" />
                  Compare material
                </Button>
              </div>
            ) : null}

            <Alert variant="default" className="mt-5 text-xs">
              <Info />
              <AlertDescription>
                {isOwner
                  ? "Use the controls above to edit, pause, or archive this listing."
                  : "Checking quantity eligibility does not reserve inventory. Inventory is reserved atomically only after the producer accepts an exchange request."}
              </AlertDescription>
            </Alert>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Building2 className="size-3.5" />
              Supplier business
            </div>
            <p className="mt-2 font-heading text-base font-semibold text-forest">
              {listing.business?.name ?? "Published Business"}
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {listing.business?.industry}
              {listing.business?.business_type
                ? ` · ${listing.business.business_type}`
                : ""}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Private contact details and street addresses remain protected and
              are not exposed in marketplace listings.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function MarketplaceListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-9 w-44" />
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-80 rounded-xl lg:col-span-2" />
            <Skeleton className="h-80 rounded-xl" />
          </div>
        </div>
      }
    >
      <ListingDetailContent params={params} />
    </Suspense>
  );
}
