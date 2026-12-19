import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Package, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ListingStatusBadge } from "@/features/marketplace/status-badge";
import { ListingRowActions } from "@/features/listings/listing-row-actions";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getMyListings } from "@/lib/db/marketplace";
import {
  LISTING_STATUSES,
  formatMoney,
  formatQuantity,
  sanitizeSearchQuery,
} from "@/lib/validation/marketplace";

export const metadata: Metadata = {
  title: "My Listings",
};

async function MyListingsContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/listings");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  if (!ctx.business.is_producer) {
    return (
      <Alert variant="warning">
        <AlertDescription>
          Waste listing management is available to businesses with the Waste
          Producer capability. Update your business role in{" "}
          <Link
            href="/settings/business"
            className="font-semibold underline underline-offset-4"
          >
            Business Settings
          </Link>
          .
        </AlertDescription>
      </Alert>
    );
  }

  const q = sanitizeSearchQuery(params.q);
  const status = typeof params.status === "string" ? params.status : "";
  const listings = await getMyListings(ctx.business.id, { q, status });
  const canDelete =
    ctx.membership.role === "owner" || ctx.membership.role === "admin";

  return (
    <div className="space-y-6">
      <PageHeader
        title="My listings"
        description={`Manage waste material listings for ${ctx.business.name}. Drafts stay private until published.`}
        actions={
          <Button nativeButton={false} render={<Link href="/listings/new" />}>
            <Plus />
            New listing
          </Button>
        }
      />

      {/* Search & status filter */}
      <form
        method="GET"
        action="/listings"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search by title, material, or category..."
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 sm:w-48">
          <Select name="status" defaultValue={status} aria-label="Filter by status">
            <option value="">All statuses</option>
            {LISTING_STATUSES.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s === "active"
                  ? "Published"
                  : s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" variant="secondary" size="sm">
            Filter
          </Button>
          {q || status ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/listings" />}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </form>

      {listings.length === 0 ? (
        <EmptyState
          icon={<Package className="size-5" />}
          title={
            q || status ? "No matching listings" : "No waste listings yet"
          }
          description={
            q || status
              ? "Try adjusting your search query or status filter."
              : "Create your first waste listing to document available stock, minimum order quantity, and pricing."
          }
          action={
            q || status ? (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/listings" />}
              >
                Clear filters
              </Button>
            ) : (
              <Button
                nativeButton={false}
                render={<Link href="/listings/new" />}
              >
                <Plus />
                Create waste listing
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border bg-surface-secondary/70 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Material</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Available</th>
                  <th className="px-4 py-3 text-right">Reserved</th>
                  <th className="px-4 py-3 text-right">Unreserved</th>
                  <th className="px-4 py-3 text-right">MOQ</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {listings.map((item) => {
                  const unreserved =
                    item.unreserved_quantity ??
                    Math.max(0, item.available_quantity - item.reserved_quantity);
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-surface-secondary/35"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/marketplace/listings/${item.id}`}
                          className="font-medium text-forest hover:text-primary hover:underline"
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {item.material_name} · {item.material_category}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <ListingStatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-foreground">
                        {formatQuantity(item.available_quantity, item.unit)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-muted-foreground">
                        {formatQuantity(item.reserved_quantity, item.unit)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums font-medium text-forest">
                        {formatQuantity(unreserved, item.unit)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-ink-secondary">
                        {formatQuantity(item.minimum_order_quantity, item.unit)}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums text-foreground whitespace-nowrap">
                        {formatMoney(item.price_per_unit, item.currency)}
                        <span className="text-xs text-muted-foreground">
                          /{item.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end">
                          <ListingRowActions
                            listingId={item.id}
                            title={item.title}
                            status={item.status}
                            reservedQuantity={item.reserved_quantity}
                            canDelete={canDelete}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export default function ListingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <MyListingsContent searchParams={searchParams} />
    </Suspense>
  );
}
