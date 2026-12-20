import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Building2, CheckCircle2, Info, Lock } from "lucide-react";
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
import {
  ExchangeStatusBadge,
  ReservationStatusBadge,
} from "@/features/exchanges/status-badge";
import {
  BuyerBenchmarkEditor,
  ExchangeLifecycleControls,
} from "@/features/exchanges/exchange-detail-client";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getExchangeDetail } from "@/lib/db/exchanges";
import { getAvailableExchangeActions } from "@/lib/validation/exchanges";
import { formatMoney, formatQuantity } from "@/lib/validation/marketplace";

export const metadata: Metadata = {
  title: "Exchange Details",
};

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function ExchangeDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?next=/exchanges/${id}`);

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const detail = await getExchangeDetail(id, ctx.business.id);
  if (!detail) {
    notFound();
  }

  const { request: req, reservation, exchange, buyerBenchmark, listingCurrent } =
    detail;
  const isProducer = req.producer_business_id === ctx.business.id;
  const isBuyer = req.buyer_business_id === ctx.business.id;
  const actions = getAvailableExchangeActions({
    status: req.status,
    isProducerParticipant: isProducer,
    isBuyerParticipant: isBuyer,
  });

  // Always prefer immutable snapshot / completed exchange record over live listing price.
  const materialValue = exchange
    ? exchange.total_material_value
    : req.agreed_quantity_in_listing_unit * req.agreed_price_per_unit;
  const currentUnreserved = listingCurrent
    ? (listingCurrent.unreserved_quantity ??
      Math.max(
        0,
        listingCurrent.available_quantity - listingCurrent.reserved_quantity
      ))
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={
            <Link href={isProducer ? "/exchanges?tab=incoming" : "/exchanges?tab=outgoing"} />
          }
        >
          <ArrowLeft className="size-4" />
          Back to exchanges
        </Button>
        <Badge variant="soft">
          Viewing as {isProducer ? "Producer" : "Buyer"}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <ExchangeStatusBadge status={req.status} />
                {reservation ? (
                  <ReservationStatusBadge status={reservation.status} />
                ) : null}
              </div>
              <CardTitle className="mt-2 font-heading text-2xl font-bold text-forest">
                {req.listing_material_name_snapshot}
              </CardTitle>
              <CardDescription>
                Request ID: <span className="font-mono text-xs">{req.id}</span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-background p-3.5">
                  <dt className="text-xs text-muted-foreground">
                    Agreed gross quantity (snapshot)
                  </dt>
                  <dd className="mt-1 font-heading text-lg font-bold tabular-nums text-forest">
                    {formatQuantity(
                      exchange
                        ? exchange.quantity
                        : req.agreed_quantity_in_listing_unit,
                      exchange ? exchange.unit : req.listing_unit_snapshot
                    )}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    Requested: {formatQuantity(req.requested_quantity, req.requested_unit)}
                    {req.usable_yield_fraction !== null
                      ? ` · Yield ${(req.usable_yield_fraction * 100).toFixed(2)}%`
                      : ""}
                  </dd>
                </div>

                <div className="rounded-lg border border-border bg-background p-3.5">
                  <dt className="text-xs text-muted-foreground">
                    Material purchase value (immutable snapshot)
                  </dt>
                  <dd className="mt-1 font-heading text-lg font-bold tabular-nums text-forest">
                    {formatMoney(materialValue, req.currency)}
                  </dd>
                  <dd className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    {formatMoney(
                      exchange ? exchange.price_per_unit : req.agreed_price_per_unit,
                      req.currency
                    )}{" "}
                    / {exchange ? exchange.unit : req.listing_unit_snapshot}
                  </dd>
                </div>
              </dl>

              {req.message ? (
                <div className="rounded-lg border border-border bg-surface-secondary/50 p-3.5 text-xs">
                  <p className="font-semibold text-foreground">
                    Request message
                  </p>
                  <p className="mt-1 whitespace-pre-line text-ink-secondary">
                    {req.message}
                  </p>
                </div>
              ) : null}

              {req.rejection_reason ? (
                <Alert variant="error">
                  <AlertDescription>
                    <span className="font-semibold">Rejection reason: </span>
                    {req.rejection_reason}
                  </AlertDescription>
                </Alert>
              ) : null}

              {req.cancellation_reason ? (
                <Alert variant="default">
                  <AlertDescription>
                    <span className="font-semibold">Cancellation reason: </span>
                    {req.cancellation_reason}
                  </AlertDescription>
                </Alert>
              ) : null}

              {/* Actual recorded timestamps only */}
              <div className="border-t border-border pt-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Recorded timestamps
                </h2>
                <dl className="mt-2.5 grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Requested</dt>
                    <dd className="font-medium text-foreground">
                      {fmtDate(req.created_at)}
                    </dd>
                  </div>
                  {req.responded_at ? (
                    <div>
                      <dt className="text-muted-foreground">
                        {req.status === "rejected" ? "Rejected" : "Accepted"}
                      </dt>
                      <dd className="font-medium text-foreground">
                        {fmtDate(req.responded_at)}
                      </dd>
                    </div>
                  ) : null}
                  {req.cancelled_at ? (
                    <div>
                      <dt className="text-muted-foreground">Cancelled</dt>
                      <dd className="font-medium text-foreground">
                        {fmtDate(req.cancelled_at)}
                      </dd>
                    </div>
                  ) : null}
                  {exchange?.completed_at || req.completed_at ? (
                    <div>
                      <dt className="text-muted-foreground">Completed</dt>
                      <dd className="font-medium text-success">
                        {fmtDate(exchange?.completed_at ?? req.completed_at)}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            </CardContent>
          </Card>

          <ExchangeLifecycleControls
            requestId={req.id}
            materialName={req.listing_material_name_snapshot}
            grossQuantityLabel={formatQuantity(
              req.agreed_quantity_in_listing_unit,
              req.listing_unit_snapshot
            )}
            unreservedStockLabel={
              listingCurrent
                ? formatQuantity(currentUnreserved, listingCurrent.unit)
                : "Unavailable"
            }
            purchaseValueLabel={formatMoney(materialValue, req.currency)}
            canAccept={actions.canAccept}
            canReject={actions.canReject}
            canCancel={actions.canCancel}
            canComplete={actions.canComplete}
            isAccepted={req.status === "accepted"}
          />

          {/* Strictly Buyer-Only Private Benchmark Section */}
          {isBuyer ? (
            <div className="space-y-4">
              {buyerBenchmark &&
              buyerBenchmark.estimated_buyer_savings !== null ? (
                <Card className="p-5 border-success/30 bg-[#ECF8F1]/40">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-forest">
                        <Lock className="size-3.5 text-primary" />
                        Private savings snapshot (buyer-only)
                      </p>
                      <p className="mt-1 font-heading text-2xl font-bold tabular-nums text-forest">
                        {buyerBenchmark.estimated_buyer_savings >= 0
                          ? `Saves ${formatMoney(buyerBenchmark.estimated_buyer_savings, buyerBenchmark.currency)}`
                          : `+${formatMoney(Math.abs(buyerBenchmark.estimated_buyer_savings), buyerBenchmark.currency)} extra`}
                      </p>
                    </div>
                    <CheckCircle2 className="size-5 text-success shrink-0" />
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                    Baseline total:{" "}
                    {buyerBenchmark.conventional_baseline_total !== null
                      ? formatMoney(
                          buyerBenchmark.conventional_baseline_total,
                          buyerBenchmark.currency
                        )
                      : "—"}
                  </p>
                </Card>
              ) : null}

              <BuyerBenchmarkEditor
                requestId={req.id}
                currency={req.currency}
                listingUnit={req.listing_unit_snapshot}
                initialBaselinePrice={
                  buyerBenchmark?.conventional_baseline_price_per_unit ?? null
                }
                initialActualTransport={
                  buyerBenchmark?.actual_transport_cost ??
                  buyerBenchmark?.estimated_transport_cost ??
                  null
                }
                initialActualProcessing={
                  buyerBenchmark?.actual_processing_cost ??
                  buyerBenchmark?.estimated_processing_cost ??
                  null
                }
              />
            </div>
          ) : null}
        </div>

        <div className="space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Building2 className="size-3.5" />
              Participants
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <p className="text-muted-foreground">Producer</p>
                <p className="font-semibold text-forest">
                  {req.producer?.name ?? "Published Producer"}
                </p>
                <p className="text-ink-secondary">{req.producer?.industry}</p>
              </div>
              <div className="border-t border-border pt-3">
                <p className="text-muted-foreground">Buyer</p>
                <p className="font-semibold text-forest">
                  {req.buyer?.name ?? "Registered Buyer"}
                </p>
                <p className="text-ink-secondary">{req.buyer?.industry}</p>
              </div>
            </div>
          </Card>

          {listingCurrent ? (
            <Card className="p-5 space-y-2 text-xs">
              <p className="font-semibold uppercase tracking-wider text-muted-foreground">
                Referenced listing
              </p>
              <Link
                href={`/marketplace/listings/${listingCurrent.id}`}
                className="block font-heading text-sm font-semibold text-forest hover:underline"
              >
                {listingCurrent.title}
              </Link>
              <p className="text-muted-foreground capitalize">
                Status: {listingCurrent.status}
              </p>
              <p className="text-ink-secondary tabular-nums">
                Current unreserved stock:{" "}
                {formatQuantity(currentUnreserved, listingCurrent.unit)}
              </p>
              <p className="text-[0.7rem] text-muted-foreground">
                Subsequent listing price edits never alter this request&apos;s
                immutable snapshot terms.
              </p>
            </Card>
          ) : null}

          <Alert variant="default" className="text-xs">
            <Info />
            <AlertDescription>
              Resyqle tracks trade snapshots and inventory reservations only.
              Payment and delivery verification happen off-platform.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    </div>
  );
}

export default function ExchangeDetailPage({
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
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </div>
      }
    >
      <ExchangeDetailContent params={params} />
    </Suspense>
  );
}
