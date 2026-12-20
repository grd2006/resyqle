"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Info,
  Plus,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MeasurementUnitSelect } from "@/features/marketplace/status-badge";
import {
  calculateProcurementCost,
  findLowestCostEligibleId,
  type ProcurementCostBreakdown,
} from "@/lib/domain/procurement";
import type { MeasurementUnit } from "@/lib/domain/units";
import { parseStrictDecimal } from "@/lib/validation/procurement";
import {
  CURRENCY_OPTIONS,
  formatMoney,
  formatQuantity,
} from "@/lib/validation/marketplace";
import type { CalculatorListingOption } from "./calculator-client";

export interface ComparisonRecommendationOption {
  id: string;
  sourceType: "material_substitution" | "resource_discovery";
  materialName: string;
  category: string;
  functionalSummary: string;
  differences: string;
  suitableApplications: string;
  unsuitableApplications: string;
  processingRequirements: string;
  limitationsOrCondition: string;
  tradeOffs: string;
  testingRequirements: string;
  safetyNotes: string;
}

interface AlternativeDraft {
  id: string;
  sourceLabel: string;
  materialName: string;
  category: string;
  listingId: string;
  recId: string;
  pricePerUnit: string;
  priceUnit: MeasurementUnit;
  currency: string;
  yieldPercent: string;
  transportCost: string;
  processingCost: string;
  functionalSummary: string;
  differences: string;
  suitableApplications: string;
  unsuitableApplications: string;
  processingRequirements: string;
  limitationsOrCondition: string;
  tradeOffs: string;
  testingRequirements: string;
  safetyNotes: string;
}

function emptyAlternative(
  slotNum: number,
  unit: MeasurementUnit,
  currency: string
): AlternativeDraft {
  return {
    id: `alt-${slotNum}`,
    sourceLabel: "Manual entry",
    materialName: "",
    category: "Not provided",
    listingId: "",
    recId: "",
    pricePerUnit: "",
    priceUnit: unit,
    currency,
    yieldPercent: "100",
    transportCost: "0",
    processingCost: "0",
    functionalSummary: "Not provided",
    differences: "Not provided",
    suitableApplications: "Not provided",
    unsuitableApplications: "Not provided",
    processingRequirements: "Unknown",
    limitationsOrCondition: "Unknown",
    tradeOffs: "Not provided",
    testingRequirements: "Requires testing",
    safetyNotes: "Requires verification",
  };
}

function buildAltFromListing(l: CalculatorListingOption): AlternativeDraft {
  return {
    id: `alt-l-${l.id.slice(0, 8)}`,
    sourceLabel: "Live marketplace listing",
    materialName: l.materialName,
    category: l.materialCategory,
    listingId: l.id,
    recId: "",
    pricePerUnit: String(l.pricePerUnit),
    priceUnit: l.unit,
    currency: l.currency,
    yieldPercent: "100",
    transportCost: "0",
    processingCost: "0",
    functionalSummary: "Not provided — verify against intended application",
    differences: "Not provided",
    suitableApplications: "Requires testing",
    unsuitableApplications: "Not provided",
    processingRequirements: "Unknown — inspect listing description",
    limitationsOrCondition: "Verify condition and contamination on site",
    tradeOffs: "Not provided",
    testingRequirements: "Requires testing",
    safetyNotes: "Requires verification",
  };
}

function buildAltFromRec(
  r: ComparisonRecommendationOption,
  unit: MeasurementUnit,
  currency: string
): AlternativeDraft {
  return {
    id: `alt-r-${r.id.slice(0, 8)}`,
    sourceLabel:
      r.sourceType === "material_substitution"
        ? "AI Material Substitution"
        : "AI Resource Discovery",
    materialName: r.materialName,
    category: r.category,
    listingId: "",
    recId: r.id,
    pricePerUnit: "",
    priceUnit: unit,
    currency,
    yieldPercent: "100",
    transportCost: "0",
    processingCost: "0",
    functionalSummary: r.functionalSummary || "Not provided",
    differences: r.differences || "Not provided",
    suitableApplications: r.suitableApplications || "Not provided",
    unsuitableApplications: r.unsuitableApplications || "Not provided",
    processingRequirements: r.processingRequirements || "Requires testing",
    limitationsOrCondition: r.limitationsOrCondition || "Unknown",
    tradeOffs: r.tradeOffs || "Not provided",
    testingRequirements: r.testingRequirements || "Requires testing",
    safetyNotes: r.safetyNotes || "Requires verification",
  };
}

export function ComparisonClient({
  listings,
  recommendations,
  initialListingId,
  initialRecId,
}: {
  listings: CalculatorListingOption[];
  recommendations: ComparisonRecommendationOption[];
  initialListingId?: string;
  initialRecId?: string;
}) {
  const [originalName, setOriginalName] = React.useState("");
  const [originalCategory, setOriginalCategory] = React.useState("");
  const [intendedApplication, setIntendedApplication] = React.useState("");
  const [usableQty, setUsableQty] = React.useState("500");
  const [requiredUnit, setRequiredUnit] = React.useState<MeasurementUnit>("kg");
  const [currency, setCurrency] = React.useState("USD");
  const [benchmarkPrice, setBenchmarkPrice] = React.useState("");

  const [alternatives, setAlternatives] = React.useState<AlternativeDraft[]>(
    () => {
      const initListing = initialListingId
        ? listings.find((l) => l.id === initialListingId)
        : undefined;
      if (initListing) {
        return [buildAltFromListing(initListing)];
      }
      const initRec = initialRecId
        ? recommendations.find((r) => r.id === initialRecId)
        : undefined;
      if (initRec) {
        return [buildAltFromRec(initRec, "kg", "USD")];
      }
      return [emptyAlternative(1, "kg", "USD")];
    }
  );

  const nextIdRef = React.useRef(2);

  function addSlot() {
    if (alternatives.length >= 3) return;
    const slotNum = nextIdRef.current++;
    setAlternatives((prev) => [
      ...prev,
      emptyAlternative(slotNum, requiredUnit, currency),
    ]);
  }

  function removeSlot(id: string) {
    setAlternatives((prev) => prev.filter((a) => a.id !== id));
  }

  function updateAlt(id: string, patch: Partial<AlternativeDraft>) {
    setAlternatives((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...patch } : a))
    );
  }

  function applyListingToAlt(altId: string, listingId: string) {
    const l = listings.find((x) => x.id === listingId);
    if (!l) {
      updateAlt(altId, { listingId: "", sourceLabel: "Manual entry" });
      return;
    }
    updateAlt(altId, {
      listingId: l.id,
      sourceLabel: "Live marketplace listing",
      materialName: l.materialName,
      category: l.materialCategory,
      pricePerUnit: String(l.pricePerUnit),
      priceUnit: l.unit,
      currency: l.currency,
    });
  }

  function applyRecToAlt(altId: string, recId: string) {
    const r = recommendations.find((x) => x.id === recId);
    if (!r) return;
    updateAlt(altId, {
      ...buildAltFromRec(r, requiredUnit, currency),
      id: altId,
      listingId: "",
    });
  }

  const qtyNum = parseStrictDecimal(usableQty);
  const benchNum = benchmarkPrice.trim()
    ? parseStrictDecimal(benchmarkPrice)
    : undefined;
  const conventionalTotal =
    qtyNum !== null && qtyNum > 0 && benchNum !== null && benchNum !== undefined
      ? qtyNum * benchNum
      : null;

  // Deterministic evaluation for each alternative sharing the same usable qty & application.
  const evaluated = alternatives.map((alt) => {
    const linkedListing = alt.listingId
      ? listings.find((l) => l.id === alt.listingId) ?? null
      : null;
    const priceNum = parseStrictDecimal(alt.pricePerUnit);
    const yieldNum = parseStrictDecimal(alt.yieldPercent);
    const transportNum = parseStrictDecimal(alt.transportCost.trim() || "0");
    const procNum = parseStrictDecimal(alt.processingCost.trim() || "0");

    let breakdown: ProcurementCostBreakdown | null = null;
    let errorMsg: string | null = null;

    if (
      qtyNum !== null &&
      qtyNum > 0 &&
      priceNum !== null &&
      yieldNum !== null &&
      yieldNum > 0 &&
      yieldNum <= 100 &&
      transportNum !== null &&
      procNum !== null
    ) {
      if (alt.currency !== currency) {
        errorMsg = `Currency mismatch (${alt.currency} vs ${currency})`;
      } else {
        try {
          breakdown = calculateProcurementCost({
            requiredUsableQuantity: qtyNum,
            requiredUnit,
            pricePerListingUnit: priceNum,
            listingUnit: alt.priceUnit,
            currency: alt.currency,
            transportationCostTotal: transportNum,
            processingCostTotal: procNum,
            usableYieldFraction: yieldNum / 100,
            conventionalBenchmarkPricePerUsableUnit:
              benchNum !== null ? benchNum : undefined,
            ...(linkedListing
              ? {
                  minimumOrderQuantity: linkedListing.minimumOrderQuantity,
                  unreservedAvailableQuantity: linkedListing.unreservedQuantity,
                }
              : {}),
          });
        } catch (err) {
          errorMsg =
            err instanceof Error ? err.message : "Incompatible unit or input";
        }
      }
    }

    const eligibleForComparison =
      breakdown !== null &&
      alt.currency === currency &&
      (breakdown.quantityEligibility === null ||
        breakdown.quantityEligibility.eligible);

    return {
      alt,
      linkedListing,
      breakdown,
      errorMsg,
      eligibleForComparison,
    };
  });

  const lowestCostId = findLowestCostEligibleId(
    evaluated.map((e) => ({
      id: e.alt.id,
      currency: e.alt.currency,
      totalProcurementCost: e.breakdown?.totalProcurementCost ?? null,
      eligibleForComparison: e.eligibleForComparison,
    })),
    currency
  );

  return (
    <div className="space-y-6">
      {/* Shared Comparison Baseline */}
      <Card>
        <CardHeader>
          <CardTitle>Original / conventional baseline</CardTitle>
          <CardDescription>
            All alternatives are evaluated against the same usable quantity,
            measurement unit, currency, and intended application.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cmp-orig">Original material name</Label>
              <Input
                id="cmp-orig"
                value={originalName}
                onChange={(e) => setOriginalName(e.target.value)}
                placeholder="e.g., Virgin ABS resin"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-cat">Category (optional)</Label>
              <Input
                id="cmp-cat"
                value={originalCategory}
                onChange={(e) => setOriginalCategory(e.target.value)}
                placeholder="e.g., Plastics & Polymers"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-app">Intended application</Label>
              <Input
                id="cmp-app"
                value={intendedApplication}
                onChange={(e) => setIntendedApplication(e.target.value)}
                placeholder="e.g., Molded electronics enclosure"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="cmp-qty">Usable quantity needed</Label>
              <Input
                id="cmp-qty"
                type="text"
                inputMode="decimal"
                value={usableQty}
                onChange={(e) => setUsableQty(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-unit">Quantity unit</Label>
              <MeasurementUnitSelect
                id="cmp-unit"
                value={requiredUnit}
                onChange={(v) => setRequiredUnit(v as MeasurementUnit)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-curr">Comparison currency</Label>
              <Select
                id="cmp-curr"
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
            <div className="space-y-1.5">
              <Label htmlFor="cmp-bench">
                Conventional price / usable {requiredUnit}
              </Label>
              <Input
                id="cmp-bench"
                type="text"
                inputMode="decimal"
                value={benchmarkPrice}
                onChange={(e) => setBenchmarkPrice(e.target.value)}
                placeholder="Optional (private)"
                className="tabular-nums"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Alternative Slots Editor */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-lg font-semibold text-forest">
            Alternatives ({alternatives.length}/3)
          </h2>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={addSlot}
            disabled={alternatives.length >= 3}
          >
            <Plus className="size-3.5" />
            Add alternative
          </Button>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {alternatives.map((alt, idx) => (
            <Card key={alt.id} className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="soft">Alternative {idx + 1}</Badge>
                {alternatives.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Remove alternative ${idx + 1}`}
                    onClick={() => removeSlot(alt.id)}
                    className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-[#FEF3F2] hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                ) : null}
              </div>

              {recommendations.length > 0 ? (
                <div className="space-y-1">
                  <Label className="text-[0.7rem] text-muted-foreground">
                    Prefill from saved AI recommendation
                  </Label>
                  <Select
                    value={alt.recId}
                    onChange={(e) => applyRecToAlt(alt.id, e.target.value)}
                    className="h-9 text-xs"
                  >
                    <option value="">Choose AI recommendation...</option>
                    {recommendations.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.materialName} (
                        {r.sourceType === "material_substitution"
                          ? "Substitution"
                          : "Discovery"}
                        )
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}

              <div className="space-y-1">
                <Label className="text-[0.7rem] text-muted-foreground">
                  Link live marketplace listing (optional)
                </Label>
                <Select
                  value={alt.listingId}
                  onChange={(e) => applyListingToAlt(alt.id, e.target.value)}
                  className="h-9 text-xs"
                >
                  <option value="">No listing linked</option>
                  {listings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title} — {formatMoney(l.pricePerUnit, l.currency)}/
                      {l.unit}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-[0.7rem] text-muted-foreground">
                  Material name
                </Label>
                <Input
                  value={alt.materialName}
                  onChange={(e) =>
                    updateAlt(alt.id, { materialName: e.target.value })
                  }
                  placeholder="Material name"
                  className="h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-[0.7rem] text-muted-foreground">
                    Price / unit
                  </Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={alt.pricePerUnit}
                    onChange={(e) =>
                      updateAlt(alt.id, { pricePerUnit: e.target.value })
                    }
                    placeholder="Unknown"
                    className="h-9 text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[0.7rem] text-muted-foreground">
                    Price unit
                  </Label>
                  <MeasurementUnitSelect
                    id={`cmp-unit-${alt.id}`}
                    value={alt.priceUnit}
                    onChange={(v) =>
                      updateAlt(alt.id, { priceUnit: v as MeasurementUnit })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label className="text-[0.7rem] text-muted-foreground">
                    Yield %
                  </Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={alt.yieldPercent}
                    onChange={(e) =>
                      updateAlt(alt.id, { yieldPercent: e.target.value })
                    }
                    className="h-9 text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[0.7rem] text-muted-foreground">
                    Transport
                  </Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={alt.transportCost}
                    onChange={(e) =>
                      updateAlt(alt.id, { transportCost: e.target.value })
                    }
                    className="h-9 text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[0.7rem] text-muted-foreground">
                    Processing
                  </Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={alt.processingCost}
                    onChange={(e) =>
                      updateAlt(alt.id, { processingCost: e.target.value })
                    }
                    className="h-9 text-xs tabular-nums"
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Side-by-side comparison</CardTitle>
          <CardDescription>
            The lowest estimated procurement cost badge applies only to
            eligible, currency-compatible alternatives with complete cost data.
            It does not imply the material is technically best without testing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="sticky left-0 z-10 w-48 bg-surface py-3 pr-4 font-semibold text-muted-foreground">
                    Factor
                  </th>
                  <th className="bg-background/60 px-4 py-3 align-top">
                    <Badge variant="neutral">Baseline</Badge>
                    <p className="mt-1.5 font-heading text-sm font-semibold text-forest">
                      {originalName || "Conventional material"}
                    </p>
                    <p className="font-normal text-muted-foreground">
                      {originalCategory || "Not provided"}
                    </p>
                  </th>
                  {evaluated.map(({ alt }, idx) => {
                    const isLowest = lowestCostId === alt.id;
                    return (
                      <th
                        key={alt.id}
                        className={cn(
                          "px-4 py-3 align-top",
                          isLowest && "bg-surface-soft/50"
                        )}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="soft">Alt {idx + 1}</Badge>
                          {isLowest ? (
                            <Badge variant="success">
                              Lowest est. eligible cost
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1.5 font-heading text-sm font-semibold text-forest">
                          {alt.materialName || "Unnamed alternative"}
                        </p>
                        <p className="font-normal text-muted-foreground">
                          {alt.category} · {alt.sourceLabel}
                        </p>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Intended application
                  </td>
                  <td className="bg-background/60 px-4 py-3">
                    {intendedApplication || "Not provided"}
                  </td>
                  {evaluated.map(({ alt }) => (
                    <td key={alt.id} className="px-4 py-3">
                      {intendedApplication || "Not provided"}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Marketplace supply
                  </td>
                  <td className="bg-background/60 px-4 py-3 text-muted-foreground">
                    Conventional benchmark
                  </td>
                  {evaluated.map(({ alt, linkedListing, breakdown }) => (
                    <td key={alt.id} className="px-4 py-3">
                      {linkedListing ? (
                        <div className="space-y-0.5">
                          <Link
                            href={`/marketplace/listings/${linkedListing.id}`}
                            className="font-semibold text-forest hover:underline inline-flex items-center gap-1"
                          >
                            {linkedListing.title}
                            <ArrowRight className="size-3" />
                          </Link>
                          <p className="text-muted-foreground tabular-nums">
                            Unreserved:{" "}
                            {formatQuantity(
                              linkedListing.unreservedQuantity,
                              linkedListing.unit
                            )}{" "}
                            · MOQ:{" "}
                            {formatQuantity(
                              linkedListing.minimumOrderQuantity,
                              linkedListing.unit
                            )}
                          </p>
                          {!linkedListing.isOwnListing &&
                          breakdown?.quantityEligibility?.eligible ? (
                            <Link
                              href={`/exchanges/new?listing=${linkedListing.id}`}
                              className="inline-block pt-1 font-medium text-primary hover:underline"
                            >
                              Request exchange
                            </Link>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">
                          No matching listing linked
                        </span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Quantity eligibility
                  </td>
                  <td className="bg-background/60 px-4 py-3 text-muted-foreground">
                    N/A (baseline)
                  </td>
                  {evaluated.map(({ alt, breakdown, errorMsg }) => (
                    <td key={alt.id} className="px-4 py-3">
                      {errorMsg ? (
                        <Badge variant="error">{errorMsg}</Badge>
                      ) : !breakdown ? (
                        <span className="text-muted-foreground">Unknown</span>
                      ) : breakdown.quantityEligibility === null ? (
                        <Badge variant="neutral">No listing stock check</Badge>
                      ) : breakdown.quantityEligibility.eligible ? (
                        <Badge variant="success">
                          <CheckCircle2 className="size-3" /> Eligible
                        </Badge>
                      ) : (
                        <Badge variant="warning">
                          <AlertTriangle className="size-3" />{" "}
                          {breakdown.quantityEligibility.reason.replaceAll("_", " ")}
                        </Badge>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Gross qty / Effective cost
                  </td>
                  <td className="bg-background/60 px-4 py-3 tabular-nums">
                    {qtyNum !== null
                      ? formatQuantity(qtyNum, requiredUnit)
                      : "Not provided"}
                    {benchNum !== null && benchNum !== undefined ? (
                      <p className="text-muted-foreground">
                        {formatMoney(benchNum, currency)} / {requiredUnit}
                      </p>
                    ) : (
                      <p className="text-muted-foreground">Not provided</p>
                    )}
                  </td>
                  {evaluated.map(({ alt, breakdown }) => (
                    <td key={alt.id} className="px-4 py-3 tabular-nums">
                      {breakdown ? (
                        <>
                          <p className="font-medium text-foreground">
                            {formatQuantity(
                              breakdown.grossRequiredInRequiredUnit,
                              breakdown.requiredUnit
                            )}
                          </p>
                          <p className="text-muted-foreground">
                            {formatMoney(
                              breakdown.effectiveCostPerUsableUnit,
                              breakdown.currency
                            )}{" "}
                            / usable {breakdown.requiredUnit}
                          </p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Unknown</span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Total procurement cost
                  </td>
                  <td className="bg-background/60 px-4 py-3 font-semibold tabular-nums text-forest">
                    {conventionalTotal !== null
                      ? formatMoney(conventionalTotal, currency)
                      : "Not provided"}
                  </td>
                  {evaluated.map(({ alt, breakdown }) => (
                    <td
                      key={alt.id}
                      className={cn(
                        "px-4 py-3 font-semibold tabular-nums",
                        lowestCostId === alt.id
                          ? "bg-surface-soft/50 text-forest"
                          : "text-foreground"
                      )}
                    >
                      {breakdown ? (
                        <>
                          <p>
                            {formatMoney(
                              breakdown.totalProcurementCost,
                              breakdown.currency
                            )}
                          </p>
                          {breakdown.estimatedSavings !== null ? (
                            <p
                              className={cn(
                                "text-[0.7rem] font-medium",
                                breakdown.estimatedSavings >= 0
                                  ? "text-success"
                                  : "text-destructive"
                              )}
                            >
                              {breakdown.estimatedSavings >= 0
                                ? `Saves ${formatMoney(breakdown.estimatedSavings, breakdown.currency)}`
                                : `+${formatMoney(Math.abs(breakdown.estimatedSavings), breakdown.currency)} extra`}
                            </p>
                          ) : null}
                        </>
                      ) : (
                        <span className="font-normal text-muted-foreground">
                          Incomplete inputs
                        </span>
                      )}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Functional fit / similarities
                  </td>
                  <td className="bg-background/60 px-4 py-3 text-muted-foreground">
                    Reference baseline
                  </td>
                  {evaluated.map(({ alt }) => (
                    <td key={alt.id} className="px-4 py-3 text-ink-secondary">
                      {alt.functionalSummary}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Key differences
                  </td>
                  <td className="bg-background/60 px-4 py-3 text-muted-foreground">
                    —
                  </td>
                  {evaluated.map(({ alt }) => (
                    <td key={alt.id} className="px-4 py-3 text-ink-secondary">
                      {alt.differences}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Processing &amp; condition
                  </td>
                  <td className="bg-background/60 px-4 py-3 text-muted-foreground">
                    Not provided
                  </td>
                  {evaluated.map(({ alt }) => (
                    <td key={alt.id} className="px-4 py-3 text-ink-secondary">
                      <p>{alt.processingRequirements}</p>
                      <p className="mt-1 text-muted-foreground">
                        {alt.limitationsOrCondition}
                      </p>
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Trade-offs
                  </td>
                  <td className="bg-background/60 px-4 py-3 text-muted-foreground">
                    —
                  </td>
                  {evaluated.map(({ alt }) => (
                    <td key={alt.id} className="px-4 py-3 text-ink-secondary">
                      {alt.tradeOffs}
                    </td>
                  ))}
                </tr>

                <tr>
                  <td className="sticky left-0 z-10 bg-surface py-3 pr-4 font-medium text-ink-secondary">
                    Testing &amp; safety
                  </td>
                  <td className="bg-background/60 px-4 py-3 text-muted-foreground">
                    Standard qualification
                  </td>
                  {evaluated.map(({ alt }) => (
                    <td key={alt.id} className="px-4 py-3 text-warning">
                      <p>{alt.testingRequirements}</p>
                      <p className="mt-1">{alt.safetyNotes}</p>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Alert variant="default" className="text-xs">
        <Info />
        <AlertDescription>
          Comparison state is ephemeral for this session and private benchmark
          inputs remain strictly in your browser. Lowest estimated cost never
          guarantees technical suitability — always validate processing,
          contamination, and safety requirements before procurement.
        </AlertDescription>
      </Alert>
    </div>
  );
}
