import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Package,
  Search,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ExchangeStatusBadge } from "@/features/exchanges/status-badge";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import {
  EXCHANGES_PAGE_SIZE,
  listExchangeRequests,
} from "@/lib/db/exchanges";
import {
  EXCHANGE_REQUEST_STATUSES,
  EXCHANGE_REQUEST_STATUS_LABELS,
} from "@/lib/validation/exchanges";
import { formatMoney, formatQuantity } from "@/lib/validation/marketplace";

export const metadata: Metadata = {
  title: "Exchanges",
};

function buildUrl(params: {
  tab: "incoming" | "outgoing";
  status: string;
  q: string;
  page: number;
}): string {
  const sp = new URLSearchParams();
  sp.set("tab", params.tab);
  if (params.status) sp.set("status", params.status);
  if (params.q) sp.set("q", params.q);
  if (params.page > 1) sp.set("page", String(params.page));
  return `/exchanges?${sp.toString()}`;
}

async function ExchangesContent({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; status?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/exchanges");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const defaultTab: "incoming" | "outgoing" = ctx.business.is_producer
    ? "incoming"
    : "outgoing";
  const tab: "incoming" | "outgoing" =
    params.tab === "incoming" && ctx.business.is_producer
      ? "incoming"
      : params.tab === "outgoing" && ctx.business.is_buyer
        ? "outgoing"
        : defaultTab;

  const statusFilter =
    params.status &&
    (EXCHANGE_REQUEST_STATUSES as readonly string[]).includes(params.status)
      ? params.status
      : "";
  const q = (params.q ?? "").trim().slice(0, 80);
  const rawPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const result = await listExchangeRequests({
    businessId: ctx.business.id,
    direction: tab,
    status: statusFilter,
    q,
    page,
  });

  const totalPages = Math.max(1, Math.ceil(result.total / EXCHANGES_PAGE_SIZE));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exchanges"
        description="Manage incoming producer requests, outgoing buyer requests, atomic reservations, and completed exchange history."
        actions={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/impact" />}
          >
            View Impact Summary
          </Button>
        }
      />

      {ctx.business.is_producer && ctx.business.is_buyer ? (
        <div
          role="tablist"
          aria-label="Exchange direction"
          className="inline-flex rounded-xl border border-border bg-surface p-1 shadow-xs"
        >
          <Link
            role="tab"
            aria-selected={tab === "incoming"}
            href="/exchanges?tab=incoming"
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "incoming"
                ? "bg-forest text-on-dark"
                : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
            )}
          >
            <Package className="size-4" />
            Incoming (Producer)
          </Link>
          <Link
            role="tab"
            aria-selected={tab === "outgoing"}
            href="/exchanges?tab=outgoing"
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              tab === "outgoing"
                ? "bg-forest text-on-dark"
                : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
            )}
          >
            <ClipboardList className="size-4" />
            Outgoing (Buyer)
          </Link>
        </div>
      ) : null}

      <form
        method="GET"
        action="/exchanges"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs"
      >
        <input type="hidden" name="tab" value={tab} />
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Filter by material name..."
            className="pl-9"
          />
        </div>
        <Select
          name="status"
          defaultValue={statusFilter}
          aria-label="Filter by status"
          className="w-52"
        >
          <option value="">All statuses</option>
          {EXCHANGE_REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {EXCHANGE_REQUEST_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <Button type="submit" size="sm">
          Apply
        </Button>
        {q || statusFilter ? (
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href={`/exchanges?tab=${tab}`} />}
          >
            Clear
          </Button>
        ) : null}
      </form>

      {result.items.length > 0 ? (
        <div className="space-y-3">
          {result.items.map((item) => {
            const counterparty =
              tab === "incoming" ? item.buyer : item.producer;
            const value =
              item.agreed_quantity_in_listing_unit * item.agreed_price_per_unit;
            const createdDate = new Date(item.created_at).toLocaleDateString(
              "en-US",
              { year: "numeric", month: "short", day: "numeric" }
            );
            return (
              <Card
                key={item.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between hover:border-border-strong transition-colors"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <ExchangeStatusBadge status={item.status} />
                    <span className="text-xs text-muted-foreground">
                      {createdDate}
                    </span>
                  </div>
                  <h2 className="font-heading text-base font-semibold text-forest truncate">
                    <Link
                      href={`/exchanges/${item.id}`}
                      className="hover:underline"
                    >
                      {item.listing_material_name_snapshot}
                    </Link>
                  </h2>
                  <p className="text-xs text-ink-secondary">
                    {tab === "incoming" ? "Buyer" : "Producer"}:{" "}
                    <strong>{counterparty?.name ?? "Registered Business"}</strong>
                    {counterparty?.industry ? ` · ${counterparty.industry}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-muted-foreground">
                      Agreed gross quantity
                    </p>
                    <p className="font-semibold tabular-nums text-foreground">
                      {formatQuantity(
                        item.agreed_quantity_in_listing_unit,
                        item.listing_unit_snapshot
                      )}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-muted-foreground">
                      Material value
                    </p>
                    <p className="font-heading text-base font-bold tabular-nums text-forest">
                      {formatMoney(value, item.currency)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    nativeButton={false}
                    render={<Link href={`/exchanges/${item.id}`} />}
                  >
                    Open
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={<ArrowLeftRight className="size-5" />}
          title={
            q || statusFilter
              ? "No matching exchanges"
              : tab === "incoming"
                ? "No incoming exchange requests yet"
                : "No outgoing exchange requests yet"
          }
          description={
            q || statusFilter
              ? "Try clearing your status or material filter."
              : tab === "incoming"
                ? "When buyers submit requests on your published listings, they will appear here for review and reservation."
                : "Browse the marketplace to request eligible industrial waste resources."
          }
          action={
            tab === "outgoing" ? (
              <Button
                size="sm"
                nativeButton={false}
                render={<Link href="/marketplace?view=supply" />}
              >
                Browse supply marketplace
              </Button>
            ) : null
          }
        />
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
          <span className="tabular-nums">
            Page {page} of {totalPages} ({result.total} total)
          </span>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <Link
                    href={buildUrl({ tab, status: statusFilter, q, page: page - 1 })}
                  />
                }
              >
                <ChevronLeft className="size-3.5" />
                Previous
              </Button>
            ) : null}
            {result.hasMore ? (
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <Link
                    href={buildUrl({ tab, status: statusFilter, q, page: page + 1 })}
                  />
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

export default function ExchangesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; status?: string; q?: string; page?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-14 w-64" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      }
    >
      <ExchangesContent searchParams={searchParams} />
    </Suspense>
  );
}
