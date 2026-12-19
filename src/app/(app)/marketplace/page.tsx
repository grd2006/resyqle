import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Package,
  ClipboardList,
  Store,
  Plus,
} from "lucide-react";
import { cn } from "cn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import {
  ListingStatusBadge,
  RequirementStatusBadge,
} from "@/features/marketplace/status-badge";
import { MarketplaceFiltersBar } from "@/features/marketplace/marketplace-filters";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import {
  MARKETPLACE_PAGE_SIZE,
  searchReverseMarketplace,
  searchSupplyMarketplace,
} from "@/lib/db/marketplace";
import {
  formatMoney,
  formatQuantity,
  parseMarketplaceFilters,
  type MarketplaceFilters,
} from "@/lib/validation/marketplace";

export const metadata: Metadata = {
  title: "Marketplace",
};

function buildUrl(
  base: MarketplaceFilters,
  overrides: Partial<MarketplaceFilters>
): string {
  const merged = { ...base, ...overrides };
  const sp = new URLSearchParams();
  sp.set("view", merged.view);
  if (merged.q) sp.set("q", merged.q);
  if (merged.category) sp.set("category", merged.category);
  if (merged.industry) sp.set("industry", merged.industry);
  if (merged.location) sp.set("location", merged.location);
  if (merged.unit) sp.set("unit", merged.unit);
  if (merged.requiredQuantity !== null) {
    sp.set("qty", String(merged.requiredQuantity));
  }
  if (merged.minRequiredQuantity !== null) {
    sp.set("minQty", String(merged.minRequiredQuantity));
  }
  if (merged.maxRequiredQuantity !== null) {
    sp.set("maxQty", String(merged.maxRequiredQuantity));
  }
  if (merged.currency) sp.set("currency", merged.currency);
  if (merged.maxPrice !== null) sp.set("maxPrice", String(merged.maxPrice));
  if (merged.minTargetPrice !== null) {
    sp.set("minPrice", String(merged.minTargetPrice));
  }
  if (merged.sort !== "recent") sp.set("sort", merged.sort);
  if (merged.page > 1) sp.set("page", String(merged.page));
  return `/marketplace?${sp.toString()}`;
}

async function MarketplaceContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/marketplace");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const defaultView: "supply" | "demand" =
    ctx.business.is_producer && !ctx.business.is_buyer ? "demand" : "supply";
  const filters = parseMarketplaceFilters(rawParams, defaultView);

  const hasActiveFilters = Boolean(
    filters.q ||
      filters.category ||
      filters.industry ||
      filters.location ||
      filters.unit ||
      filters.requiredQuantity !== null ||
      filters.minRequiredQuantity !== null ||
      filters.maxRequiredQuantity !== null ||
      filters.currency ||
      filters.maxPrice !== null ||
      filters.minTargetPrice !== null ||
      filters.rawMinQty ||
      filters.rawMaxQty ||
      filters.rawMinPrice ||
      filters.sort !== "recent"
  );

  const supplyResult =
    filters.view === "supply"
      ? await searchSupplyMarketplace(filters, ctx.business.id)
      : null;
  const demandResult =
    filters.view === "demand"
      ? await searchReverseMarketplace(filters)
      : null;

  const totalResults =
    filters.view === "supply"
      ? (supplyResult?.total ?? 0)
      : (demandResult?.total ?? 0);
  const hasMore =
    filters.view === "supply"
      ? (supplyResult?.hasMore ?? false)
      : (demandResult?.hasMore ?? false);
  const totalPages = Math.max(1, Math.ceil(totalResults / MARKETPLACE_PAGE_SIZE));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marketplace"
        description="Browse published industrial waste supply and registered buyer procurement requirements."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {ctx.business.is_producer ? (
              <Button
                variant={filters.view === "demand" ? "default" : "outline"}
                size="sm"
                nativeButton={false}
                render={<Link href="/listings/new" />}
              >
                <Plus />
                New listing
              </Button>
            ) : null}
            {ctx.business.is_buyer ? (
              <Button
                variant={filters.view === "supply" ? "default" : "outline"}
                size="sm"
                nativeButton={false}
                render={<Link href="/requirements/new" />}
              >
                <Plus />
                New requirement
              </Button>
            ) : null}
          </div>
        }
      />

      {/* Segmented Tabs: Supply vs Reverse Marketplace */}
      <div
        role="tablist"
        aria-label="Marketplace view"
        className="inline-flex rounded-xl border border-border bg-surface p-1 shadow-xs"
      >
        <Link
          role="tab"
          aria-selected={filters.view === "supply"}
          href={`/marketplace?view=supply`}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            filters.view === "supply"
              ? "bg-forest text-on-dark"
              : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
          )}
        >
          <Package className="size-4" />
          Available Resources
        </Link>
        <Link
          role="tab"
          aria-selected={filters.view === "demand"}
          href={`/marketplace?view=demand`}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            filters.view === "demand"
              ? "bg-forest text-on-dark"
              : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
          )}
        >
          <ClipboardList className="size-4" />
          Buyer Demand
        </Link>
      </div>

      {/* Interactive Filters Bar (URL-synchronized Client Component) */}
      <MarketplaceFiltersBar
        key={[
          filters.view,
          filters.q,
          filters.category,
          filters.industry,
          filters.location,
          filters.rawUnit,
          filters.requiredQuantity ?? "",
          filters.rawMinQty,
          filters.rawMaxQty,
          filters.rawCurrency,
          filters.maxPrice ?? "",
          filters.rawMinPrice,
          filters.rawSort,
        ].join("|")}
        filters={filters}
        totalResults={totalResults}
        hasActiveFilters={hasActiveFilters}
      />

      {filters.view === "demand" && demandResult?.isTruncated ? (
        <Alert variant="warning">
          <AlertTriangle />
          <AlertDescription>
            Showing matches from the first{" "}
            <span className="font-medium tabular-nums">
              {demandResult.scannedCount.toLocaleString("en-US")}
            </span>{" "}
            active buyer requirements. Narrow your search, category, location,
            unit, or currency filters to evaluate all requirements exhaustively.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Results: Supply Marketplace */}
      {filters.view === "supply" ? (
        supplyResult && supplyResult.items.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {supplyResult.items.map((item) => {
              const isOwn = item.business_id === ctx.business.id;
              const unreserved =
                item.unreserved_quantity ??
                Math.max(0, item.available_quantity - item.reserved_quantity);
              const location = [item.city, item.state_region, item.country]
                .filter(Boolean)
                .join(", ");

              return (
                <Card
                  key={item.id}
                  className="flex flex-col justify-between p-5 transition-colors hover:border-border-strong"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Badge variant="soft">{item.material_category}</Badge>
                      <div className="flex items-center gap-1.5">
                        {isOwn ? (
                          <Badge variant="neutral">Your listing</Badge>
                        ) : null}
                        <ListingStatusBadge status={item.status} />
                      </div>
                    </div>

                    <h2 className="mt-3 font-heading text-base font-semibold leading-snug text-forest">
                      <Link
                        href={`/marketplace/listings/${item.id}`}
                        className="hover:text-primary hover:underline"
                      >
                        {item.title}
                      </Link>
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-ink-secondary">
                      {item.material_name}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>

                    <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-3 text-xs">
                      <div>
                        <p className="text-muted-foreground">Unreserved stock</p>
                        <p className="mt-0.5 font-semibold tabular-nums text-forest">
                          {formatQuantity(unreserved, item.unit)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">MOQ</p>
                        <p className="mt-0.5 font-medium tabular-nums text-foreground">
                          {formatQuantity(item.minimum_order_quantity, item.unit)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-border pt-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-heading text-base font-bold tabular-nums text-forest">
                          {formatMoney(item.price_per_unit, item.currency)}
                          <span className="text-xs font-normal text-muted-foreground">
                            /{item.unit}
                          </span>
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        nativeButton={false}
                        render={
                          <Link href={`/marketplace/listings/${item.id}`} />
                        }
                      >
                        View details
                        <ArrowRight className="size-3.5" />
                      </Button>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[0.7rem] text-muted-foreground">
                      <span className="truncate font-medium text-ink-secondary">
                        {item.business?.name ?? "Verified Business"}
                        {item.business?.industry
                          ? ` · ${item.business.industry}`
                          : ""}
                      </span>
                      {location ? (
                        <span className="inline-flex shrink-0 items-center gap-1">
                          <MapPin className="size-3" />
                          <span className="max-w-28 truncate">{location}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<Store className="size-5" />}
            title={
              hasActiveFilters
                ? "No matching waste listings"
                : "No published waste listings yet"
            }
            description={
              hasActiveFilters
                ? "Try broadening your search, removing the quantity filter, or clearing filters."
                : "Published industrial waste listings from businesses will appear here once posted."
            }
            action={
              hasActiveFilters ? (
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link href="/marketplace?view=supply" />}
                >
                  Clear filters
                </Button>
              ) : ctx.business.is_producer ? (
                <Button
                  nativeButton={false}
                  render={<Link href="/listings/new" />}
                >
                  <Plus />
                  Create waste listing
                </Button>
              ) : null
            }
          />
        )
      ) : /* Results: Reverse Marketplace */
      demandResult && demandResult.items.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {demandResult.items.map((item) => {
            const isOwn = item.business_id === ctx.business.id;
            const location = [item.city, item.state_region, item.country]
              .filter(Boolean)
              .join(", ");

            return (
              <Card
                key={item.id}
                className="flex flex-col justify-between p-5 transition-colors hover:border-border-strong"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="neutral">
                      {item.material_category ?? "General"}
                    </Badge>
                    <div className="flex items-center gap-1.5">
                      {isOwn ? (
                        <Badge variant="soft">Your requirement</Badge>
                      ) : null}
                      <RequirementStatusBadge status={item.status} />
                    </div>
                  </div>

                  <h2 className="mt-3 font-heading text-base font-semibold leading-snug text-forest">
                    <Link
                      href={`/marketplace/requirements/${item.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {item.title}
                    </Link>
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-ink-secondary">
                    Seeking: {item.requested_material}
                  </p>
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    <strong>Application:</strong> {item.intended_application}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg border border-border bg-surface-soft/50 p-3 text-xs">
                    <div>
                      <p className="text-muted-foreground">Required quantity</p>
                      <p className="mt-0.5 font-semibold tabular-nums text-forest">
                        {formatQuantity(item.required_quantity, item.unit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Public budget</p>
                      <p className="mt-0.5 font-medium tabular-nums text-foreground">
                        {item.target_price_per_unit !== null
                          ? `${formatMoney(item.target_price_per_unit, item.currency)}/${item.unit}`
                          : item.max_total_budget !== null
                            ? `Max ${formatMoney(item.max_total_budget, item.currency)}`
                            : "Open"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 border-t border-border pt-3.5">
                  <div className="flex items-center justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={
                        <Link href={`/marketplace/requirements/${item.id}`} />
                      }
                    >
                      View details
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[0.7rem] text-muted-foreground">
                    <span className="truncate font-medium text-ink-secondary">
                      {item.business?.name ?? "Registered Buyer"}
                      {item.business?.industry
                        ? ` · ${item.business.industry}`
                        : ""}
                    </span>
                    {location ? (
                      <span className="inline-flex shrink-0 items-center gap-1">
                        <MapPin className="size-3" />
                        <span className="max-w-28 truncate">{location}</span>
                      </span>
                    ) : null}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<ClipboardList className="size-5" />}
          title={
            filters.demandFilterError
              ? "Adjust your filters to view requirements"
              : hasActiveFilters
                ? "No matching buyer requirements"
                : "No published buyer demand yet"
          }
          description={
            filters.demandFilterError
              ? filters.demandFilterError
              : hasActiveFilters
                ? "Try adjusting your search keywords, quantity bounds, target price, or clearing filters."
                : "Published procurement requirements from buyers will appear here once posted."
          }
          action={
            hasActiveFilters ? (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/marketplace?view=demand" />}
              >
                Clear filters
              </Button>
            ) : ctx.business.is_buyer ? (
              <Button
                nativeButton={false}
                render={<Link href="/requirements/new" />}
              >
                <Plus />
                Post requirement
              </Button>
            ) : null
          }
        />
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
          <span className="tabular-nums">
            Page {filters.page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            {filters.page > 1 ? (
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <Link href={buildUrl(filters, { page: filters.page - 1 })} />
                }
              >
                <ChevronLeft className="size-3.5" />
                Previous
              </Button>
            ) : null}
            {hasMore ? (
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <Link href={buildUrl(filters, { page: filters.page + 1 })} />
                }
              >
                Next
                <ChevronRight className="size-3.5" />
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-11 w-72 rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </div>
      }
    >
      <MarketplaceContent searchParams={searchParams} />
    </Suspense>
  );
}
