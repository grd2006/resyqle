import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Info,
  Lock,
  Package,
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
import { PageHeader, SectionHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { MonthlyExchangeCountChart } from "@/features/impact/impact-charts";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getImpactData } from "@/lib/db/exchanges";
import {
  groupImpactQuantitiesByDimension,
  groupImpactValuesByCurrency,
} from "@/lib/validation/exchanges";
import { formatMoney, formatQuantity } from "@/lib/validation/marketplace";

export const metadata: Metadata = {
  title: "Impact",
};

async function ImpactContent() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/impact");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const { summaryRows, recentExchanges, buyerBenchmarksWithSavings } =
    await getImpactData(ctx.business.id);

  // Strictly separate producer (outgoing) vs buyer (incoming) rows so dual-role
  // businesses never double-count the same exchange.
  const producerRows = summaryRows.filter((r) => r.role === "producer");
  const buyerRows = summaryRows.filter((r) => r.role === "buyer");

  const producerCount = producerRows.reduce(
    (sum, r) => sum + Number(r.completed_exchange_count),
    0
  );
  const buyerCount = buyerRows.reduce(
    (sum, r) => sum + Number(r.completed_exchange_count),
    0
  );
  const producerQtyByDim = groupImpactQuantitiesByDimension(producerRows);
  const buyerQtyByDim = groupImpactQuantitiesByDimension(buyerRows);
  const producerValueByCurrency = groupImpactValuesByCurrency(producerRows);
  const buyerValueByCurrency = groupImpactValuesByCurrency(buyerRows);

  const buyerBenchmarkCoverage = buyerBenchmarksWithSavings.filter(
    (b) => b.estimated_buyer_savings !== null
  ).length;

  // Monthly completed exchange counts (actual recorded completion dates only).
  const monthBuckets = new Map<string, number>();
  for (const ex of recentExchanges) {
    const month = new Date(ex.completed_at).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
    });
    monthBuckets.set(month, (monthBuckets.get(month) ?? 0) + 1);
  }
  const monthlyData = [...monthBuckets.entries()]
    .map(([month, count]) => ({ month, count }))
    .reverse();

  const hasAnyCompleted = producerCount > 0 || buyerCount > 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Circular Resource Impact"
        description="Verified metrics derived strictly from completed exchanges. Pending, accepted, rejected, and cancelled requests never inflate totals."
        actions={
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/exchanges" />}
          >
            View Exchanges
          </Button>
        }
      />

      <Alert variant="default">
        <Info />
        <AlertDescription>
          Resyqle measures <strong>material exchanged</strong> and{" "}
          <strong>secondary resources sourced</strong> strictly by compatible
          measurement dimension and separate currency. It does not fabricate
          carbon emissions, water savings, or verified landfill diversion
          figures.
        </AlertDescription>
      </Alert>

      {!hasAnyCompleted ? (
        <EmptyState
          icon={<BarChart3 className="size-5" />}
          title="No completed exchanges yet"
          description="Impact metrics populate automatically once an accepted exchange is marked completed by the producer."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                size="sm"
                nativeButton={false}
                render={<Link href="/marketplace" />}
              >
                Explore marketplace
              </Button>
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<Link href="/exchanges" />}
              >
                Open exchanges
              </Button>
            </div>
          }
        />
      ) : (
        <>
          {ctx.business.is_producer ? (
            <section className="space-y-4">
              <SectionHeader
                title="Producer impact (outgoing material exchanged)"
                description="Completed supply transactions fulfilled by your business."
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <Card className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">
                      Completed outgoing exchanges
                    </p>
                    <Package className="size-4 text-primary" />
                  </div>
                  <p className="mt-2 font-heading text-3xl font-bold tabular-nums text-forest">
                    {producerCount}
                  </p>
                </Card>

                <Card className="p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Material exchanged (by dimension)
                  </p>
                  <div className="mt-2 space-y-1 text-sm">
                    {producerQtyByDim.length > 0 ? (
                      producerQtyByDim.map((d) => (
                        <p
                          key={d.dimension}
                          className="font-semibold tabular-nums text-forest capitalize"
                        >
                          {d.dimension}:{" "}
                          {formatQuantity(d.totalInBaseUnit, d.baseUnit)}
                        </p>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">None yet</p>
                    )}
                  </div>
                </Card>

                <Card className="p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Material sales value (by currency)
                  </p>
                  <div className="mt-2 space-y-1 text-sm">
                    {producerValueByCurrency.length > 0 ? (
                      producerValueByCurrency.map((v) => (
                        <p
                          key={v.currency}
                          className="font-semibold tabular-nums text-forest"
                        >
                          {formatMoney(v.totalMaterialValue, v.currency)}
                        </p>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">None yet</p>
                    )}
                  </div>
                </Card>
              </div>
            </section>
          ) : null}

          {ctx.business.is_buyer ? (
            <section className="space-y-4">
              <SectionHeader
                title="Buyer impact (secondary resources sourced)"
                description="Completed incoming transactions. Procurement savings remain strictly private to your buyer business."
              />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">
                      Completed incoming exchanges
                    </p>
                    <ClipboardList className="size-4 text-primary" />
                  </div>
                  <p className="mt-2 font-heading text-3xl font-bold tabular-nums text-forest">
                    {buyerCount}
                  </p>
                </Card>

                <Card className="p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Resources sourced (by dimension)
                  </p>
                  <div className="mt-2 space-y-1 text-sm">
                    {buyerQtyByDim.length > 0 ? (
                      buyerQtyByDim.map((d) => (
                        <p
                          key={d.dimension}
                          className="font-semibold tabular-nums text-forest capitalize"
                        >
                          {d.dimension}:{" "}
                          {formatQuantity(d.totalInBaseUnit, d.baseUnit)}
                        </p>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">None yet</p>
                    )}
                  </div>
                </Card>

                <Card className="p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Material purchase value (by currency)
                  </p>
                  <div className="mt-2 space-y-1 text-sm">
                    {buyerValueByCurrency.length > 0 ? (
                      buyerValueByCurrency.map((v) => (
                        <p
                          key={v.currency}
                          className="font-semibold tabular-nums text-forest"
                        >
                          {formatMoney(v.totalMaterialValue, v.currency)}
                        </p>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">None yet</p>
                    )}
                  </div>
                </Card>

                <Card className="p-5 border-primary/20 bg-surface-soft/30">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-forest">
                    <Lock className="size-3 text-primary" />
                    Est. buyer savings (private)
                  </p>
                  <div className="mt-2 space-y-1 text-sm">
                    {buyerValueByCurrency.some(
                      (v) => v.totalEstimatedBuyerSavings !== null
                    ) ? (
                      buyerValueByCurrency.map((v) =>
                        v.totalEstimatedBuyerSavings !== null ? (
                          <p
                            key={v.currency}
                            className={
                              v.totalEstimatedBuyerSavings >= 0
                                ? "font-semibold tabular-nums text-success"
                                : "font-semibold tabular-nums text-destructive"
                            }
                          >
                            {v.totalEstimatedBuyerSavings >= 0
                              ? formatMoney(
                                  v.totalEstimatedBuyerSavings,
                                  v.currency
                                )
                              : `+${formatMoney(Math.abs(v.totalEstimatedBuyerSavings), v.currency)} extra`}
                          </p>
                        ) : null
                      )
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        No benchmarks recorded
                      </p>
                    )}
                  </div>
                  <p className="mt-1.5 text-[0.7rem] text-muted-foreground tabular-nums">
                    Coverage: {buyerBenchmarkCoverage} of {buyerCount} completed
                  </p>
                </Card>
              </div>
            </section>
          ) : null}

          <MonthlyExchangeCountChart data={monthlyData} />

          <Card>
            <CardHeader>
              <CardTitle>Recent completed exchanges</CardTitle>
              <CardDescription>
                Immutable snapshot terms recorded upon completion.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {recentExchanges.slice(0, 15).map((ex) => {
                const asProducer = ex.producer_business_id === ctx.business.id;
                const counterparty = asProducer ? ex.buyer : ex.producer;
                return (
                  <div
                    key={ex.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge variant={asProducer ? "soft" : "neutral"}>
                          {asProducer ? "Outgoing" : "Incoming"}
                        </Badge>
                        <Link
                          href={`/exchanges/${ex.exchange_request_id}`}
                          className="font-semibold text-forest hover:underline"
                        >
                          {ex.material_name}
                        </Link>
                      </div>
                      <p className="text-muted-foreground">
                        {asProducer ? "Buyer" : "Producer"}:{" "}
                        {counterparty?.name ?? "Registered Business"} ·{" "}
                        {new Date(ex.completed_at).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-medium tabular-nums">
                        {formatQuantity(ex.quantity, ex.unit)}
                      </span>
                      <span className="font-semibold tabular-nums text-forest">
                        {formatMoney(ex.total_material_value, ex.currency)}
                      </span>
                      <Link
                        href={`/exchanges/${ex.exchange_request_id}`}
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="size-3.5" />
                        <ArrowRight className="size-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default function ImpactPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-14 w-64" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
        </div>
      }
    >
      <ImpactContent />
    </Suspense>
  );
}
