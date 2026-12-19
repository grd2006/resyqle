"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { MeasurementUnitSelect } from "./status-badge";
import {
  checkQuantityEligibility,
  type MeasurementUnit,
} from "@/lib/domain/units";
import { DECIMAL_4_REGEX, formatQuantity } from "@/lib/validation/marketplace";

/**
 * Advisory client-side MOQ and unreserved-stock eligibility checker.
 * Uses the exact same deterministic unit normalization rules as the server
 * and PostgreSQL RPCs. Does NOT reserve inventory.
 */
export function QuantityEligibilityChecker({
  listingUnit,
  minimumOrderQuantity,
  unreservedQuantity,
}: {
  listingUnit: MeasurementUnit;
  minimumOrderQuantity: number;
  unreservedQuantity: number;
}) {
  const [qtyText, setQtyText] = React.useState("");
  const [selectedUnit, setSelectedUnit] =
    React.useState<MeasurementUnit>(listingUnit);

  const result = React.useMemo(() => {
    const trimmed = qtyText.trim();
    if (!trimmed) return null;
    if (!DECIMAL_4_REGEX.test(trimmed)) {
      return {
        kind: "error" as const,
        title: "Invalid quantity",
        message: "Enter a positive number with up to 4 decimal places.",
      };
    }
    const parsed = Number(trimmed);
    const check = checkQuantityEligibility({
      requiredQuantity: parsed,
      requiredUnit: selectedUnit,
      minimumOrderQuantity,
      unreservedAvailableQuantity: unreservedQuantity,
      listingUnit,
    });

    if (check.eligible && check.grossRequiredInListingUnit !== null) {
      return {
        kind: "success" as const,
        title: "Quantity eligible",
        message: `${formatQuantity(parsed, selectedUnit)} normalizes to ${formatQuantity(check.grossRequiredInListingUnit, listingUnit)}, within MOQ (${formatQuantity(minimumOrderQuantity, listingUnit)}) and unreserved stock (${formatQuantity(unreservedQuantity, listingUnit)}).`,
      };
    }

    if (check.reason === "incompatible_units") {
      return {
        kind: "error" as const,
        title: "Incompatible measurement unit",
        message: `Cannot convert ${selectedUnit} to ${listingUnit}. Choose a compatible unit in the same dimension (mass, volume, or count).`,
      };
    }

    if (check.reason === "below_moq") {
      return {
        kind: "warning" as const,
        title: "Below minimum order quantity",
        message: `${formatQuantity(check.grossRequiredInListingUnit ?? parsed, listingUnit)} is below the listing MOQ of ${formatQuantity(minimumOrderQuantity, listingUnit)}.`,
      };
    }

    if (check.reason === "exceeds_available_stock") {
      return {
        kind: "warning" as const,
        title: "Exceeds unreserved stock",
        message: `${formatQuantity(check.grossRequiredInListingUnit ?? parsed, listingUnit)} exceeds currently unreserved stock of ${formatQuantity(unreservedQuantity, listingUnit)}. Future estimated generation is not counted as available stock.`,
      };
    }

    return {
      kind: "error" as const,
      title: "Not eligible",
      message: "Enter a valid positive quantity to check eligibility.",
    };
  }, [qtyText, selectedUnit, listingUnit, minimumOrderQuantity, unreservedQuantity]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="elig-qty">Required quantity</Label>
          <Input
            id="elig-qty"
            type="text"
            inputMode="decimal"
            value={qtyText}
            onChange={(e) => setQtyText(e.target.value)}
            placeholder={`e.g., ${minimumOrderQuantity}`}
            className="tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="elig-unit">Unit</Label>
          <MeasurementUnitSelect
            id="elig-unit"
            value={selectedUnit}
            onChange={(val) => setSelectedUnit(val as MeasurementUnit)}
          />
        </div>
      </div>

      {result ? (
        <Alert
          variant={
            result.kind === "success"
              ? "success"
              : result.kind === "warning"
                ? "warning"
                : "error"
          }
        >
          {result.kind === "success" ? <CheckCircle2 /> : <AlertCircle />}
          <div>
            <AlertTitle>{result.title}</AlertTitle>
            <AlertDescription>{result.message}</AlertDescription>
          </div>
        </Alert>
      ) : (
        <div className="flex items-start gap-2 rounded-lg border border-border bg-surface-secondary/50 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Advisory check against the currently fetched inventory snapshot
            (MOQ ≤ required quantity ≤ unreserved stock). Checking eligibility
            does not reserve inventory.
          </span>
        </div>
      )}
    </div>
  );
}
