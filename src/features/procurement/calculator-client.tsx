"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Info,
  RotateCcw,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MeasurementUnitSelect } from "@/features/marketplace/status-badge";
import {
  calculateProcurementCost,
  type ProcurementCostBreakdown,
} from "@/lib/domain/procurement";
import type { MeasurementUnit } from "@/lib/domain/units";
import {
  parseStrictDecimal,
  procurementCalculatorFormSchema,
} from "@/lib/validation/procurement";
import {
  CURRENCY_OPTIONS,
  formatMoney,
  formatQuantity,
} from "@/lib/validation/marketplace";

export interface CalculatorListingOption {
  id: string;
  businessId: string;
  businessName: string;
  title: string;
  materialName: string;
  materialCategory: string;
  unit: MeasurementUnit;
  pricePerUnit: number;
  currency: string;
  minimumOrderQuantity: number;
  unreservedQuantity: number;
  isOwnListing: boolean;
}

export interface CalculatorRequirementOption {
  id: string;
  title: string;
  requestedMaterial: string;
  intendedApplication: string;
  requiredQuantity: number;
  unit: MeasurementUnit;
  currency: string;
}

interface CalculatorClientProps {
  listings: CalculatorListingOption[];
  requirements: CalculatorRequirementOption[];
  initialListingId?: string;
  initialRequirementId?: string;
}

function getEligibilityBanner(breakdown: ProcurementCostBreakdown) {
  const elig = breakdown.quantityEligibility;
  if (!elig) return null;
  if (elig.eligible) {
    return {
      variant: "success" as const,
      title: "Eligible for listed stock & MOQ",
      message: `Gross purchase quantity of ${formatQuantity(elig.grossRequiredInListingUnit ?? 0, elig.listingUnit)} satisfies MOQ and unreserved stock. Availability is advisory until exchange reservation.`,
    };
  }
  switch (elig.reason) {
    case "incompatible_units":
      return {
        variant: "error" as const,
        title: "Incompatible measurement units",
        message: `Cannot compare ${breakdown.requiredUnit} directly with listing unit ${elig.listingUnit}. Select a compatible unit in the same dimension.`,
      };
    case "below_moq":
      return {
        variant: "warning" as const,
        title: "Ineligible — below supplier MOQ",
        message: `Gross purchase quantity (${formatQuantity(elig.grossRequiredInListingUnit ?? 0, elig.listingUnit)}) is below the supplier minimum order quantity. Shown breakdown is hypothetical only.`,
      };
    case "exceeds_available_stock":
      return {
        variant: "warning" as const,
        title: "Ineligible — insufficient unreserved stock",
        message: `Gross purchase quantity (${formatQuantity(elig.grossRequiredInListingUnit ?? 0, elig.listingUnit)}) exceeds currently unreserved stock (estimated future generation is never counted). Shown breakdown is hypothetical only.`,
      };
    default:
      return {
        variant: "warning" as const,
        title: "Eligibility check unavailable",
        message: "Review quantity, yield, and unit inputs.",
      };
  }
}

export function CalculatorClient({
  listings,
  requirements,
  initialListingId,
  initialRequirementId,
}: CalculatorClientProps) {
  const preselectedListing = initialListingId
    ? listings.find((l) => l.id === initialListingId)
    : undefined;
  const preselectedReq = initialRequirementId
    ? requirements.find((r) => r.id === initialRequirementId)
    : undefined;

  const [mode, setMode] = React.useState<"manual" | "marketplace">(
    preselectedListing ? "marketplace" : "manual"
  );
  const [selectedListingId, setSelectedListingId] = React.useState(
    preselectedListing?.id ?? ""
  );
  const [selectedReqId, setSelectedReqId] = React.useState(
    preselectedReq?.id ?? ""
  );

  const [usableQty, setUsableQty] = React.useState(
    preselectedReq ? String(preselectedReq.requiredQuantity) : "500"
  );
  const [requiredUnit, setRequiredUnit] = React.useState<MeasurementUnit>(
    preselectedReq?.unit ?? preselectedListing?.unit ?? "kg"
  );
  const [pricePerUnit, setPricePerUnit] = React.useState(
    preselectedListing ? String(preselectedListing.pricePerUnit) : ""
  );
  const [priceUnit, setPriceUnit] = React.useState<MeasurementUnit>(
    preselectedListing?.unit ?? preselectedReq?.unit ?? "kg"
  );
  const [currency, setCurrency] = React.useState(
    preselectedListing?.currency ?? preselectedReq?.currency ?? "USD"
  );
  const [yieldPercent, setYieldPercent] = React.useState("100");
  const [transportCost, setTransportCost] = React.useState("0");
  const [processingCost, setProcessingCost] = React.useState("0");
  const [benchmarkPrice, setBenchmarkPrice] = React.useState("");

  const activeListing =
    mode === "marketplace"
      ? listings.find((l) => l.id === selectedListingId) ?? null
      : null;

  function applyListing(id: string) {
    setSelectedListingId(id);
    const l = listings.find((item) => item.id === id);
    if (!l) return;
    setPricePerUnit(String(l.pricePerUnit));
    setPriceUnit(l.unit);
    setCurrency(l.currency);
    if (!selectedReqId) {
      setRequiredUnit(l.unit);
    }
  }

  function applyRequirement(id: string) {
    setSelectedReqId(id);
    const r = requirements.find((item) => item.id === id);
    if (!r) return;
    setUsableQty(String(r.requiredQuantity));
    setRequiredUnit(r.unit);
    if (!activeListing) {
      setCurrency(r.currency);
      setPriceUnit(r.unit);
    }
  }

  function handleReset() {
    setSelectedListingId("");
    setSelectedReqId("");
    setUsableQty("");
    setRequiredUnit("kg");
    setPricePerUnit("");
    setPriceUnit("kg");
    setCurrency("USD");
    setYieldPercent("100");
    setTransportCost("0");
    setProcessingCost("0");
    setBenchmarkPrice("");
  }

  // Deterministic validation & live calculation (zero AI calls).
  const validation = procurementCalculatorFormSchema.safeParse({
    requiredUsableQuantity: usableQty,
    requiredUnit,
    pricePerUnit,
    priceUnit,
    currency,
    yieldPercent,
    transportationCost: transportCost.trim() || "0",
    processingCost: processingCost.trim() || "0",
    conventionalBenchmarkPrice: benchmarkPrice,
  });

  const fieldErrors: Record<string, string> = {};
  if (!validation.success) {
    for (const issue of validation.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    }
  }

  const currencyMismatch =
    activeListing !== null && currency !== activeListing.currency;

  let breakdown: ProcurementCostBreakdown | null = null;
  let calcError: string | null = null;

  if (validation.success && !currencyMismatch) {
    const qtyNum = parseStrictDecimal(usableQty)!;
    const priceNum = parseStrictDecimal(pricePerUnit)!;
    const yieldNum = parseStrictDecimal(yieldPercent)!;
    const transportNum = parseStrictDecimal(transportCost.trim() || "0")!;
    const procNum = parseStrictDecimal(processingCost.trim() || "0")!;
    const benchNum = benchmarkPrice.trim()
      ? parseStrictDecimal(benchmarkPrice)!
      : undefined;

    try {
      breakdown = calculateProcurementCost({
        requiredUsableQuantity: qtyNum,
        requiredUnit,
        pricePerListingUnit: priceNum,
        listingUnit: priceUnit,
        currency,
        transportationCostTotal: transportNum,
        processingCostTotal: procNum,
        usableYieldFraction: yieldNum / 100,
        conventionalBenchmarkPricePerUsableUnit: benchNum,
        ...(activeListing
          ? {
              minimumOrderQuantity: activeListing.minimumOrderQuantity,
              unreservedAvailableQuantity: activeListing.unreservedQuantity,
            }
          : {}),
      });
    } catch (err) {
      calcError =
        err instanceof Error ? err.message : "Unable to calculate cost.";
    }
  }

  const eligibilityBanner = breakdown ? getEligibilityBanner(breakdown) : null;

  const costBreakdownChartData = breakdown
    ? [
        {
          label: "Material",
          amount: breakdown.materialPurchaseCost,
          fill: "#122C24",
        },
        {
          label: "Transport",
          amount: breakdown.transportationCostTotal,
          fill: "#287D55",
        },
        {
          label: "Processing",
          amount: breakdown.processingCostTotal,
          fill: "#729584",
        },
      ]
    : [];

  const compareChartData =
    breakdown && breakdown.conventionalBaselineTotalCost !== null
      ? [
          {
            label: "Waste Total",
            amount: breakdown.totalProcurementCost,
            fill: "#287D55",
          },
          {
            label: "Conventional",
            amount: breakdown.conventionalBaselineTotalCost,
            fill: "#C5D3C8",
          },
        ]
      : [];

  return (
    <div className="space-y-6">
      {/* Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Calculation mode"
          className="inline-flex rounded-xl border border-border bg-surface p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "manual"}
            onClick={() => setMode("manual")}
            className={cn(
              "cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === "manual"
                ? "bg-forest text-on-dark"
                : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
            )}
          >
            Manual Calculation
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "marketplace"}
            onClick={() => setMode("marketplace")}
            className={cn(
              "cursor-pointer rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === "marketplace"
                ? "bg-forest text-on-dark"
                : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
            )}
          >
            From Marketplace Listing
          </button>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={handleReset}>
          <RotateCcw className="size-3.5" />
          Reset inputs
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left: Inputs */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Procurement assumptions &amp; inputs</CardTitle>
            <CardDescription>
              All calculations run deterministically in your browser using exact
              unit conversions. Never enter guesses as verified facts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {mode === "marketplace" ? (
              <div className="space-y-4 rounded-xl border border-border bg-surface-soft/40 p-4">
                <div className="space-y-1.5">
                  <Label htmlFor="calc-listing">
                    Published waste listing (live stock &amp; price)
                  </Label>
                  <Select
                    id="calc-listing"
                    value={selectedListingId}
                    onChange={(e) => applyListing(e.target.value)}
                  >
                    <option value="">Select a published listing...</option>
                    {listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} — {formatMoney(l.pricePerUnit, l.currency)}/
                        {l.unit} (Unreserved:{" "}
                        {formatQuantity(l.unreservedQuantity, l.unit)})
                      </option>
                    ))}
                  </Select>
                </div>

                {activeListing ? (
                  <div className="grid gap-2 text-xs sm:grid-cols-3">
                    <div className="rounded-lg border border-border bg-surface p-2.5">
                      <p className="text-muted-foreground">Live price</p>
                      <p className="mt-0.5 font-semibold tabular-nums text-forest">
                        {formatMoney(
                          activeListing.pricePerUnit,
                          activeListing.currency
                        )}
                        /{activeListing.unit}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface p-2.5">
                      <p className="text-muted-foreground">Unreserved stock</p>
                      <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                        {formatQuantity(
                          activeListing.unreservedQuantity,
                          activeListing.unit
                        )}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-surface p-2.5">
                      <p className="text-muted-foreground">MOQ</p>
                      <p className="mt-0.5 font-semibold tabular-nums text-foreground">
                        {formatQuantity(
                          activeListing.minimumOrderQuantity,
                          activeListing.unit
                        )}
                      </p>
                    </div>
                  </div>
                ) : null}

                {activeListing?.isOwnListing ? (
                  <Alert variant="warning">
                    <Info />
                    <AlertDescription>
                      This is your own listing. Calculations are shown for
                      reference only.
                    </AlertDescription>
                  </Alert>
                ) : null}
              </div>
            ) : null}

            {requirements.length > 0 ? (
              <div className="space-y-1.5">
                <Label htmlFor="calc-req">
                  Prefill usable quantity from your requirement (optional)
                </Label>
                <Select
                  id="calc-req"
                  value={selectedReqId}
                  onChange={(e) => applyRequirement(e.target.value)}
                >
                  <option value="">Manual usable quantity</option>
                  {requirements.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({formatQuantity(r.requiredQuantity, r.unit)})
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="calc-usable">
                  Required usable material quantity
                </Label>
                <Input
                  id="calc-usable"
                  type="text"
                  inputMode="decimal"
                  value={usableQty}
                  onChange={(e) => setUsableQty(e.target.value)}
                  placeholder="e.g., 500"
                  aria-invalid={Boolean(usableQty && fieldErrors.requiredUsableQuantity)}
                  className="tabular-nums"
                />
                {usableQty && fieldErrors.requiredUsableQuantity ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.requiredUsableQuantity}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-req-unit">Quantity unit</Label>
                <MeasurementUnitSelect
                  id="calc-req-unit"
                  value={requiredUnit}
                  onChange={(v) => setRequiredUnit(v as MeasurementUnit)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="calc-price">
                  Waste price per unit
                  {activeListing ? " (editable estimate)" : ""}
                </Label>
                <Input
                  id="calc-price"
                  type="text"
                  inputMode="decimal"
                  value={pricePerUnit}
                  onChange={(e) => setPricePerUnit(e.target.value)}
                  placeholder="e.g., 35"
                  aria-invalid={Boolean(pricePerUnit && fieldErrors.pricePerUnit)}
                  className="tabular-nums"
                />
                {pricePerUnit && fieldErrors.pricePerUnit ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.pricePerUnit}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-price-unit">Price unit</Label>
                <MeasurementUnitSelect
                  id="calc-price-unit"
                  value={priceUnit}
                  onChange={(v) => setPriceUnit(v as MeasurementUnit)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-currency">Currency</Label>
                <Select
                  id="calc-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCY_OPTIONS.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {currencyMismatch && activeListing ? (
              <Alert variant="error">
                <AlertCircle />
                <AlertDescription>
                  Currency mismatch: selected listing is priced in{" "}
                  <strong>{activeListing.currency}</strong>. Switch currency to{" "}
                  {activeListing.currency} — Resyqle never performs fictional
                  currency conversions.
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="calc-yield">
                  Usable yield % (estimate)
                </Label>
                <Input
                  id="calc-yield"
                  type="text"
                  inputMode="decimal"
                  value={yieldPercent}
                  onChange={(e) => setYieldPercent(e.target.value)}
                  placeholder="e.g., 80"
                  aria-invalid={Boolean(yieldPercent && fieldErrors.yieldPercent)}
                  className="tabular-nums"
                />
                {yieldPercent && fieldErrors.yieldPercent ? (
                  <p className="text-xs text-destructive">
                    {fieldErrors.yieldPercent}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-transport">
                  Total transport cost ({currency})
                </Label>
                <Input
                  id="calc-transport"
                  type="text"
                  inputMode="decimal"
                  value={transportCost}
                  onChange={(e) => setTransportCost(e.target.value)}
                  placeholder="0 (order total)"
                  aria-invalid={Boolean(fieldErrors.transportationCost)}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-proc">
                  Total processing cost ({currency})
                </Label>
                <Input
                  id="calc-proc"
                  type="text"
                  inputMode="decimal"
                  value={processingCost}
                  onChange={(e) => setProcessingCost(e.target.value)}
                  placeholder="0 (order total)"
                  aria-invalid={Boolean(fieldErrors.processingCost)}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5 border-t border-border pt-4">
              <Label htmlFor="calc-bench">
                Conventional benchmark price per usable {requiredUnit} ({currency}
                , optional &amp; private)
              </Label>
              <Input
                id="calc-bench"
                type="text"
                inputMode="decimal"
                value={benchmarkPrice}
                onChange={(e) => setBenchmarkPrice(e.target.value)}
                placeholder={`Optional — price per usable ${requiredUnit}`}
                aria-invalid={Boolean(
                  benchmarkPrice && fieldErrors.conventionalBenchmarkPrice
                )}
                className="tabular-nums"
              />
              <p className="text-xs text-muted-foreground">
                Assumed to represent comparable usable material cost only (does
                not include separate conventional transport/processing unless
                baked into your benchmark). Kept strictly in your browser —
                never shared with producers.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Right: Results */}
        <div className="space-y-5 lg:col-span-2">
          {breakdown ? (
            <>
              {eligibilityBanner ? (
                <Alert variant={eligibilityBanner.variant}>
                  {eligibilityBanner.variant === "success" ? (
                    <CheckCircle2 />
                  ) : (
                    <AlertTriangle />
                  )}
                  <AlertDescription>
                    <span className="block font-semibold">
                      {eligibilityBanner.title}
                    </span>
                    <span className="mt-0.5 block text-xs">
                      {eligibilityBanner.message}
                    </span>
                  </AlertDescription>
                </Alert>
              ) : null}

              <Card className="p-6">
                <p className="text-xs font-medium text-muted-foreground">
                  Total estimated procurement cost
                </p>
                <p className="mt-1 font-heading text-3xl font-bold tabular-nums text-forest">
                  {formatMoney(
                    breakdown.totalProcurementCost,
                    breakdown.currency
                  )}
                </p>
                <p className="mt-1 text-xs text-ink-secondary tabular-nums">
                  Effective cost:{" "}
                  <strong>
                    {formatMoney(
                      breakdown.effectiveCostPerUsableUnit,
                      breakdown.currency
                    )}{" "}
                    / usable {breakdown.requiredUnit}
                  </strong>
                </p>

                <dl className="mt-5 space-y-2.5 border-t border-border pt-4 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Gross quantity required</dt>
                    <dd className="font-semibold tabular-nums text-forest">
                      {formatQuantity(
                        breakdown.grossRequiredInRequiredUnit,
                        breakdown.requiredUnit
                      )}
                      {breakdown.listingUnit !== breakdown.requiredUnit ? (
                        <span className="block text-right text-xs font-normal text-muted-foreground">
                          ({formatQuantity(
                            breakdown.grossRequiredInListingUnit,
                            breakdown.listingUnit
                          )})
                        </span>
                      ) : null}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">
                      Estimated processing loss
                    </dt>
                    <dd className="tabular-nums text-ink-secondary">
                      {formatQuantity(
                        breakdown.estimatedProcessingLossInRequiredUnit,
                        breakdown.requiredUnit
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-border pt-2.5">
                    <dt className="text-muted-foreground">Material purchase cost</dt>
                    <dd className="tabular-nums font-medium">
                      {formatMoney(
                        breakdown.materialPurchaseCost,
                        breakdown.currency
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Transportation (total)</dt>
                    <dd className="tabular-nums">
                      {formatMoney(
                        breakdown.transportationCostTotal,
                        breakdown.currency
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Processing (total)</dt>
                    <dd className="tabular-nums">
                      {formatMoney(
                        breakdown.processingCostTotal,
                        breakdown.currency
                      )}
                    </dd>
                  </div>

                  {breakdown.conventionalBaselineTotalCost !== null ? (
                    <>
                      <div className="flex justify-between gap-2 border-t border-border pt-2.5">
                        <dt className="text-muted-foreground">
                          Conventional baseline cost
                        </dt>
                        <dd className="tabular-nums font-medium">
                          {formatMoney(
                            breakdown.conventionalBaselineTotalCost,
                            breakdown.currency
                          )}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="font-medium text-foreground">
                          {(breakdown.estimatedSavings ?? 0) >= 0
                            ? "Estimated savings"
                            : "Additional cost vs benchmark"}
                        </dt>
                        <dd
                          className={cn(
                            "tabular-nums font-bold",
                            (breakdown.estimatedSavings ?? 0) >= 0
                              ? "text-success"
                              : "text-destructive"
                          )}
                        >
                          {formatMoney(
                            Math.abs(breakdown.estimatedSavings ?? 0),
                            breakdown.currency
                          )}
                          {breakdown.savingsPercentage !== null
                            ? ` (${Math.abs(breakdown.savingsPercentage).toFixed(2)}%)`
                            : ""}
                        </dd>
                      </div>
                    </>
                  ) : (
                    <p className="border-t border-border pt-2.5 text-xs text-muted-foreground">
                      Enter a conventional benchmark price above to estimate
                      savings or additional cost.
                    </p>
                  )}
                </dl>

                {activeListing ? (
                  <div className="mt-5 space-y-2 border-t border-border pt-4">
                    {!activeListing.isOwnListing &&
                    breakdown.quantityEligibility?.eligible ? (
                      <Button
                        size="sm"
                        className="w-full"
                        nativeButton={false}
                        render={
                          <Link
                            href={`/exchanges/new?listing=${activeListing.id}${selectedReqId ? `&requirement=${selectedReqId}` : ""}`}
                          />
                        }
                      >
                        Request exchange
                        <ArrowRight className="size-3.5" />
                      </Button>
                    ) : null}
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      nativeButton={false}
                      render={
                        <Link href={`/marketplace/listings/${activeListing.id}`} />
                      }
                    >
                      Open listing details
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                ) : null}
              </Card>

              {/* Cost Breakdown Chart */}
              <Card className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Cost breakdown ({breakdown.currency})
                </p>
                <div className="mt-3 h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={costBreakdownChartData}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DE" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#43554B" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#57675E" }} axisLine={false} tickLine={false} width={58} />
                      <Tooltip
                        formatter={(value) =>
                          formatMoney(Number(value ?? 0), breakdown.currency)
                        }
                        contentStyle={{
                          borderRadius: 8,
                          borderColor: "#DCE5DE",
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="amount" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                        {costBreakdownChartData.map((entry) => (
                          <Cell key={entry.label} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {compareChartData.length > 0 ? (
                  <>
                    <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Waste vs. conventional benchmark
                    </p>
                    <div className="mt-3 h-36 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={compareChartData}
                          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#DCE5DE" vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#43554B" }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: "#57675E" }} axisLine={false} tickLine={false} width={58} />
                          <Tooltip
                            formatter={(value) =>
                              formatMoney(Number(value ?? 0), breakdown.currency)
                            }
                            contentStyle={{
                              borderRadius: 8,
                              borderColor: "#DCE5DE",
                              fontSize: 12,
                            }}
                          />
                          <Bar dataKey="amount" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                            {compareChartData.map((entry) => (
                              <Cell key={entry.label} fill={entry.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                ) : null}
              </Card>
            </>
          ) : (
            <Card className="p-6 text-center">
              <span className="mx-auto flex size-10 items-center justify-center rounded-xl bg-surface-soft text-primary">
                <Calculator className="size-5" />
              </span>
              <h2 className="mt-3 font-heading text-base font-semibold text-forest">
                Enter valid procurement values
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {calcError ??
                  fieldErrors.requiredUnit ??
                  fieldErrors.pricePerUnit ??
                  fieldErrors.requiredUsableQuantity ??
                  fieldErrors.yieldPercent ??
                  "Provide usable quantity, compatible units, purchase price, and yield percentage to view the full cost breakdown."}
              </p>
            </Card>
          )}

          <Alert variant="default" className="text-xs">
            <Info />
            <AlertDescription>
              Estimates are advisory decision support only. Calculations never
              reserve inventory, create exchange requests, or expose private
              buyer benchmarks.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    </div>
  );
}
