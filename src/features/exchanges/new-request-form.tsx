"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  Lock,
  Send,
} from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MeasurementUnitSelect } from "@/features/marketplace/status-badge";
import { calculateProcurementCost } from "@/lib/domain/procurement";
import {
  areUnitsCompatible,
  ceilToQuantityPrecision,
  checkQuantityEligibility,
  convertQuantity,
  roundToPrecision,
  type MeasurementUnit,
} from "@/lib/domain/units";
import { parseStrictDecimal } from "@/lib/validation/procurement";
import { formatMoney, formatQuantity } from "@/lib/validation/marketplace";
import { createExchangeRequestAction } from "./actions";

interface ListingPreview {
  id: string;
  title: string;
  materialName: string;
  materialCategory: string;
  description: string;
  producerName: string;
  producerIndustry: string;
  location: string;
  unit: MeasurementUnit;
  pricePerUnit: number;
  currency: string;
  minimumOrderQuantity: number;
  unreservedQuantity: number;
}

interface RequirementOption {
  id: string;
  title: string;
  requiredQuantity: number;
  unit: MeasurementUnit;
}

export function NewExchangeRequestForm({
  listing,
  requirements,
  initialRequirementId,
}: {
  listing: ListingPreview;
  requirements: RequirementOption[];
  initialRequirementId?: string;
}) {
  const router = useRouter();
  const initialReq = initialRequirementId
    ? requirements.find((r) => r.id === initialRequirementId)
    : undefined;

  const [requirementId, setRequirementId] = React.useState(initialReq?.id ?? "");
  const [requestedQuantity, setRequestedQuantity] = React.useState(
    initialReq ? String(initialReq.requiredQuantity) : ""
  );
  const [requestedUnit, setRequestedUnit] = React.useState<MeasurementUnit>(
    initialReq?.unit ?? listing.unit
  );
  const [isUsableQuantity, setIsUsableQuantity] = React.useState(true);
  const [yieldPercent, setYieldPercent] = React.useState("100");
  const [transportCost, setTransportCost] = React.useState("");
  const [processingCost, setProcessingCost] = React.useState("");
  const [baselinePrice, setBaselinePrice] = React.useState("");
  const [message, setMessage] = React.useState("");

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const submittedRef = React.useRef(false);

  function handleSelectRequirement(id: string) {
    setRequirementId(id);
    const req = requirements.find((r) => r.id === id);
    if (!req) return;
    setRequestedQuantity(String(req.requiredQuantity));
    setRequestedUnit(req.unit);
  }

  // Live deterministic calculation matching deployed `create_exchange_request` RPC semantics.
  const qtyNum = parseStrictDecimal(requestedQuantity);
  const yieldNum = parseStrictDecimal(yieldPercent || "100");
  const transportNum = transportCost.trim()
    ? parseStrictDecimal(transportCost)
    : 0;
  const procNum = processingCost.trim() ? parseStrictDecimal(processingCost) : 0;
  const baselineNum = baselinePrice.trim()
    ? parseStrictDecimal(baselinePrice)
    : undefined;

  let previewError: string | null = null;
  let grossInListingUnit: number | null = null;
  let materialPurchaseValue: number | null = null;
  let estimatedLandedTotal: number | null = null;
  let estimatedSavings: number | null = null;
  let eligible: boolean | null = null;
  let eligibilityNote: string | null = null;

  if (qtyNum !== null && qtyNum > 0 && yieldNum !== null && yieldNum > 0 && yieldNum <= 100) {
    if (!areUnitsCompatible(requestedUnit, listing.unit)) {
      previewError = `Incompatible measurement units: cannot compare ${requestedUnit} with listing unit ${listing.unit}.`;
      eligible = false;
    } else {
      const yieldFraction = yieldNum / 100;
      if (isUsableQuantity) {
        const calc = calculateProcurementCost({
          requiredUsableQuantity: qtyNum,
          requiredUnit: requestedUnit,
          pricePerListingUnit: listing.pricePerUnit,
          listingUnit: listing.unit,
          currency: listing.currency,
          transportationCostTotal: transportNum ?? 0,
          processingCostTotal: procNum ?? 0,
          usableYieldFraction: yieldFraction,
          minimumOrderQuantity: listing.minimumOrderQuantity,
          unreservedAvailableQuantity: listing.unreservedQuantity,
        });
        grossInListingUnit = calc.grossRequiredInListingUnit;
        materialPurchaseValue = calc.materialPurchaseCost;
        estimatedLandedTotal = calc.totalProcurementCost;
        eligible = calc.quantityEligibility?.eligible ?? false;
        eligibilityNote =
          calc.quantityEligibility?.reason === "below_moq"
            ? `Gross quantity (${formatQuantity(grossInListingUnit, listing.unit)}) is below MOQ (${formatQuantity(listing.minimumOrderQuantity, listing.unit)}).`
            : calc.quantityEligibility?.reason === "exceeds_available_stock"
              ? `Gross quantity (${formatQuantity(grossInListingUnit, listing.unit)}) exceeds unreserved stock (${formatQuantity(listing.unreservedQuantity, listing.unit)}).`
              : null;
      } else {
        // Direct gross quantity (matches RPC `p_is_usable_quantity = false`).
        grossInListingUnit = ceilToQuantityPrecision(
          convertQuantity(qtyNum, requestedUnit, listing.unit)
        );
        const check = checkQuantityEligibility({
          requiredQuantity: qtyNum,
          requiredUnit: requestedUnit,
          minimumOrderQuantity: listing.minimumOrderQuantity,
          unreservedAvailableQuantity: listing.unreservedQuantity,
          listingUnit: listing.unit,
        });
        materialPurchaseValue = roundToPrecision(
          grossInListingUnit * listing.pricePerUnit,
          4
        );
        estimatedLandedTotal = roundToPrecision(
          materialPurchaseValue + (transportNum ?? 0) + (procNum ?? 0),
          4
        );
        eligible = check.eligible;
        eligibilityNote =
          check.reason === "below_moq"
            ? `Quantity (${formatQuantity(grossInListingUnit, listing.unit)}) is below MOQ (${formatQuantity(listing.minimumOrderQuantity, listing.unit)}).`
            : check.reason === "exceeds_available_stock"
              ? `Quantity (${formatQuantity(grossInListingUnit, listing.unit)}) exceeds unreserved stock (${formatQuantity(listing.unreservedQuantity, listing.unit)}).`
              : null;
      }

      // RPC baseline math multiplies `conventional_baseline_price_per_unit` by usable qty in `listing.unit`.
      if (baselineNum !== null && baselineNum !== undefined && grossInListingUnit !== null && estimatedLandedTotal !== null) {
        const usableInListingUnit = grossInListingUnit * yieldFraction;
        const baselineTotal = roundToPrecision(
          usableInListingUnit * baselineNum,
          4
        );
        estimatedSavings = roundToPrecision(
          baselineTotal - estimatedLandedTotal,
          4
        );
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || submittedRef.current) return;
    setError(null);
    setSubmitting(true);
    submittedRef.current = true;
    try {
      const res = await createExchangeRequestAction({
        listingId: listing.id,
        requirementId: requirementId || "",
        expectedPricePerUnit: listing.pricePerUnit,
        expectedCurrency: listing.currency,
        requestedQuantity,
        requestedUnit,
        yieldPercent: yieldPercent || "100",
        isUsableQuantity,
        estimatedTransportCost: transportCost,
        estimatedProcessingCost: processingCost,
        conventionalBaselinePricePerUsableListingUnit: baselinePrice,
        message,
      });
      if (res.status === "error") {
        setError(res.message);
        submittedRef.current = false;
      } else if (res.redirectTo) {
        router.replace(res.redirectTo);
        router.refresh();
      }
    } catch {
      setError("Unable to submit request right now. Please try again.");
      submittedRef.current = false;
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <form onSubmit={handleSubmit} className="space-y-5 lg:col-span-3">
        <Card>
          <CardHeader>
            <CardTitle>Request terms</CardTitle>
            <CardDescription>
              Submitting creates a pending request only. Inventory is reserved
              atomically only after the producer accepts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error ? (
              <Alert variant="error">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            {requirements.length > 0 ? (
              <div className="space-y-1.5">
                <Label htmlFor="ex-req">
                  Link to your buyer requirement (optional)
                </Label>
                <Select
                  id="ex-req"
                  value={requirementId}
                  onChange={(e) => handleSelectRequirement(e.target.value)}
                >
                  <option value="">No linked requirement</option>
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
                <Label htmlFor="ex-qty">
                  {isUsableQuantity
                    ? "Required usable quantity"
                    : "Gross order quantity"}
                </Label>
                <Input
                  id="ex-qty"
                  type="text"
                  inputMode="decimal"
                  value={requestedQuantity}
                  onChange={(e) => setRequestedQuantity(e.target.value)}
                  placeholder="e.g., 500"
                  required
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ex-unit">Unit</Label>
                <MeasurementUnitSelect
                  id="ex-unit"
                  value={requestedUnit}
                  onChange={(v) => setRequestedUnit(v as MeasurementUnit)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ex-yield">Estimated usable yield (%)</Label>
                <Input
                  id="ex-yield"
                  type="text"
                  inputMode="decimal"
                  value={yieldPercent}
                  onChange={(e) => setYieldPercent(e.target.value)}
                  placeholder="100"
                  className="tabular-nums"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                  <Checkbox
                    checked={isUsableQuantity}
                    onChange={(e) => setIsUsableQuantity(e.target.checked)}
                  />
                  <span>
                    Adjust gross order upward so usable yield meets this target
                  </span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ex-msg">Message to producer (optional)</Label>
              <Textarea
                id="ex-msg"
                rows={2}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share pickup window or packaging notes (avoid confidential pricing)..."
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-surface-soft/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lock className="size-4 text-primary" />
              Buyer-private procurement assumptions (optional)
            </CardTitle>
            <CardDescription>
              Stored exclusively in your buyer-private record. Producers can
              never see your transport, processing, baseline price, or savings.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ex-transport" className="text-xs">
                Est. transport ({listing.currency} total)
              </Label>
              <Input
                id="ex-transport"
                type="text"
                inputMode="decimal"
                value={transportCost}
                onChange={(e) => setTransportCost(e.target.value)}
                placeholder="0"
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ex-proc" className="text-xs">
                Est. processing ({listing.currency} total)
              </Label>
              <Input
                id="ex-proc"
                type="text"
                inputMode="decimal"
                value={processingCost}
                onChange={(e) => setProcessingCost(e.target.value)}
                placeholder="0"
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ex-bench" className="text-xs">
                Baseline / usable {listing.unit} ({listing.currency})
              </Label>
              <Input
                id="ex-bench"
                type="text"
                inputMode="decimal"
                value={baselinePrice}
                onChange={(e) => setBaselinePrice(e.target.value)}
                placeholder="Optional"
                className="tabular-nums"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            nativeButton={false}
            render={<Link href={`/marketplace/listings/${listing.id}`} />}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={submitting || eligible === false || Boolean(previewError)}
          >
            {submitting ? (
              <>
                <Loader2 className="animate-spin" />
                Submitting request...
              </>
            ) : (
              <>
                <Send />
                Submit exchange request
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Right Summary */}
      <div className="space-y-5 lg:col-span-2">
        <Card className="p-5 space-y-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Selected listing
            </p>
            <h2 className="mt-1 font-heading text-lg font-semibold text-forest">
              {listing.title}
            </h2>
            <p className="text-xs text-ink-secondary">
              {listing.materialName} · {listing.producerName}
            </p>
          </div>

          <dl className="space-y-2 border-t border-border pt-3 text-xs">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Listed price</dt>
              <dd className="font-semibold tabular-nums text-forest">
                {formatMoney(listing.pricePerUnit, listing.currency)} /{" "}
                {listing.unit}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Unreserved stock</dt>
              <dd className="tabular-nums font-medium">
                {formatQuantity(listing.unreservedQuantity, listing.unit)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">MOQ</dt>
              <dd className="tabular-nums font-medium">
                {formatQuantity(listing.minimumOrderQuantity, listing.unit)}
              </dd>
            </div>
          </dl>

          {previewError ? (
            <Alert variant="error">
              <AlertCircle />
              <AlertDescription>{previewError}</AlertDescription>
            </Alert>
          ) : eligible === false && eligibilityNote ? (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertDescription>
                <span className="block font-semibold">Not eligible</span>
                <span className="mt-0.5 block text-xs">{eligibilityNote}</span>
              </AlertDescription>
            </Alert>
          ) : eligible === true ? (
            <Alert variant="success">
              <CheckCircle2 />
              <AlertDescription>
                <span className="block font-semibold">
                  Eligible against current stock
                </span>
                <span className="mt-0.5 block text-xs">
                  Gross quantity:{" "}
                  {formatQuantity(grossInListingUnit ?? 0, listing.unit)}. Final
                  eligibility is verified atomically on submit and acceptance.
                </span>
              </AlertDescription>
            </Alert>
          ) : null}

          {materialPurchaseValue !== null && grossInListingUnit !== null ? (
            <dl className="space-y-2 border-t border-border pt-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">
                  Gross order (listing unit)
                </dt>
                <dd className="font-semibold tabular-nums text-forest">
                  {formatQuantity(grossInListingUnit, listing.unit)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="font-medium text-foreground">
                  Material purchase value (snapshot)
                </dt>
                <dd className="font-bold tabular-nums text-forest">
                  {formatMoney(materialPurchaseValue, listing.currency)}
                </dd>
              </div>
              {estimatedLandedTotal !== null &&
              estimatedLandedTotal !== materialPurchaseValue ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    Est. landed cost (buyer-private)
                  </dt>
                  <dd className="tabular-nums font-medium">
                    {formatMoney(estimatedLandedTotal, listing.currency)}
                  </dd>
                </div>
              ) : null}
              {estimatedSavings !== null ? (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    {estimatedSavings >= 0
                      ? "Est. savings (buyer-private)"
                      : "Est. extra cost (buyer-private)"}
                  </dt>
                  <dd
                    className={
                      estimatedSavings >= 0
                        ? "tabular-nums font-semibold text-success"
                        : "tabular-nums font-semibold text-destructive"
                    }
                  >
                    {formatMoney(Math.abs(estimatedSavings), listing.currency)}
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </Card>

        <Alert variant="default" className="text-xs">
          <Info />
          <AlertDescription>
            Resyqle records trade terms and inventory reservations only. Payment
            settlement and physical logistics occur off-platform.
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
}
