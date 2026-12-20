import {
  ceilToQuantityPrecision,
  checkQuantityEligibility,
  convertQuantity,
  roundToPrecision,
  type MeasurementUnit,
  type QuantityEligibilityResult,
} from "./units.ts";

/**
 * Deterministic True Procurement Cost Calculator (domain layer).
 *
 * Explicitly avoids assuming that transportation or processing costs are
 * per-unit: both are provided as total costs for the order in `currency`.
 *
 * Formulas:
 *   gross_required_quantity = required_usable_quantity / yield_fraction
 *   material_purchase_cost  = gross_required_quantity * price_per_unit
 *   total_procurement_cost  = material_purchase_cost + transportation_cost + processing_cost
 *   effective_cost_per_usable_unit = total_procurement_cost / required_usable_quantity
 *   estimated_savings = comparable_conventional_procurement_cost - total_procurement_cost
 */
export interface ProcurementCostInput {
  /** Desired usable material quantity after processing/yield loss. */
  requiredUsableQuantity: number;
  requiredUnit: MeasurementUnit;
  /** Listed price per `listingUnit` of the waste material. */
  pricePerListingUnit: number;
  listingUnit: MeasurementUnit;
  currency: string;
  /** Total transportation cost for this order in `currency` (not assumed per-unit). */
  transportationCostTotal: number;
  /** Total processing/preparation cost for this order in `currency` (not assumed per-unit). */
  processingCostTotal: number;
  /** Usable material yield fraction in (0, 1]. Defaults to 1 (100% usable). */
  usableYieldFraction: number;
  /** Optional total comparable conventional procurement cost for the same usable quantity in `currency`. */
  conventionalBaselineTotalCost?: number;
  /** Optional conventional benchmark price per usable unit in `currency` (used when total cost is omitted). */
  conventionalBenchmarkPricePerUsableUnit?: number;
  /** Optional listing MOQ and currently unreserved stock to attach deterministic eligibility check. */
  minimumOrderQuantity?: number;
  unreservedAvailableQuantity?: number;
}

export interface ProcurementCostBreakdown {
  currency: string;
  requiredUsableQuantity: number;
  requiredUnit: MeasurementUnit;
  listingUnit: MeasurementUnit;
  usableYieldFraction: number;
  grossRequiredInRequiredUnit: number;
  grossRequiredInListingUnit: number;
  estimatedProcessingLossInRequiredUnit: number;
  materialPurchaseCost: number;
  transportationCostTotal: number;
  processingCostTotal: number;
  totalProcurementCost: number;
  effectiveCostPerUsableUnit: number;
  conventionalBaselineTotalCost: number | null;
  estimatedSavings: number | null;
  savingsPercentage: number | null;
  quantityEligibility: QuantityEligibilityResult | null;
}

export function calculateProcurementCost(
  input: ProcurementCostInput
): ProcurementCostBreakdown {
  const {
    requiredUsableQuantity,
    requiredUnit,
    pricePerListingUnit,
    listingUnit,
    currency,
    transportationCostTotal,
    processingCostTotal,
    usableYieldFraction,
    conventionalBaselineTotalCost,
    conventionalBenchmarkPricePerUsableUnit,
    minimumOrderQuantity,
    unreservedAvailableQuantity,
  } = input;

  if (!Number.isFinite(requiredUsableQuantity) || requiredUsableQuantity <= 0) {
    throw new RangeError("requiredUsableQuantity must be positive.");
  }
  if (!Number.isFinite(usableYieldFraction) || usableYieldFraction <= 0 || usableYieldFraction > 1) {
    throw new RangeError("usableYieldFraction must be within (0, 1].");
  }
  if (!Number.isFinite(pricePerListingUnit) || pricePerListingUnit < 0) {
    throw new RangeError("pricePerListingUnit cannot be negative.");
  }
  if (!Number.isFinite(transportationCostTotal) || transportationCostTotal < 0) {
    throw new RangeError("transportationCostTotal cannot be negative.");
  }
  if (!Number.isFinite(processingCostTotal) || processingCostTotal < 0) {
    throw new RangeError("processingCostTotal cannot be negative.");
  }
  if (
    conventionalBaselineTotalCost !== undefined &&
    (!Number.isFinite(conventionalBaselineTotalCost) ||
      conventionalBaselineTotalCost < 0)
  ) {
    throw new RangeError("conventionalBaselineTotalCost cannot be negative.");
  }
  if (
    conventionalBenchmarkPricePerUsableUnit !== undefined &&
    (!Number.isFinite(conventionalBenchmarkPricePerUsableUnit) ||
      conventionalBenchmarkPricePerUsableUnit < 0)
  ) {
    throw new RangeError(
      "conventionalBenchmarkPricePerUsableUnit cannot be negative."
    );
  }

  const grossRequiredInRequiredUnit = ceilToQuantityPrecision(
    requiredUsableQuantity / usableYieldFraction
  );
  const grossRequiredInListingUnit = ceilToQuantityPrecision(
    convertQuantity(grossRequiredInRequiredUnit, requiredUnit, listingUnit)
  );
  const estimatedProcessingLossInRequiredUnit = roundToPrecision(
    Math.max(0, grossRequiredInRequiredUnit - requiredUsableQuantity),
    4
  );

  const materialPurchaseCost = roundToPrecision(
    grossRequiredInListingUnit * pricePerListingUnit,
    4
  );
  const totalProcurementCost = roundToPrecision(
    materialPurchaseCost + transportationCostTotal + processingCostTotal,
    4
  );
  const effectiveCostPerUsableUnit = roundToPrecision(
    totalProcurementCost / requiredUsableQuantity,
    4
  );

  const resolvedConventionalTotal =
    conventionalBaselineTotalCost !== undefined
      ? roundToPrecision(conventionalBaselineTotalCost, 4)
      : conventionalBenchmarkPricePerUsableUnit !== undefined
        ? roundToPrecision(
            requiredUsableQuantity * conventionalBenchmarkPricePerUsableUnit,
            4
          )
        : undefined;

  const estimatedSavings =
    resolvedConventionalTotal !== undefined
      ? roundToPrecision(resolvedConventionalTotal - totalProcurementCost, 4)
      : null;

  const savingsPercentage =
    resolvedConventionalTotal !== undefined &&
    resolvedConventionalTotal > 0 &&
    estimatedSavings !== null
      ? roundToPrecision(
          (estimatedSavings / resolvedConventionalTotal) * 100,
          2
        )
      : null;

  const quantityEligibility =
    minimumOrderQuantity !== undefined &&
    unreservedAvailableQuantity !== undefined
      ? checkQuantityEligibility({
          requiredQuantity: requiredUsableQuantity,
          requiredUnit,
          usableYieldFraction,
          minimumOrderQuantity,
          unreservedAvailableQuantity,
          listingUnit,
        })
      : null;

  return {
    currency,
    requiredUsableQuantity,
    requiredUnit,
    listingUnit,
    usableYieldFraction,
    grossRequiredInRequiredUnit,
    grossRequiredInListingUnit,
    estimatedProcessingLossInRequiredUnit,
    materialPurchaseCost,
    transportationCostTotal,
    processingCostTotal,
    totalProcurementCost,
    effectiveCostPerUsableUnit,
    conventionalBaselineTotalCost: resolvedConventionalTotal ?? null,
    estimatedSavings,
    savingsPercentage,
    quantityEligibility,
  };
}

export interface ComparisonEconomicCandidate {
  id: string;
  currency: string;
  totalProcurementCost: number | null;
  eligibleForComparison: boolean;
}

/**
 * Identifies the single lowest estimated total procurement cost ONLY among
 * comparable, eligible alternatives sharing `targetCurrency`.
 * Never treats an ineligible listing, missing cost, or mismatched currency as lowest.
 */
export function findLowestCostEligibleId(
  candidates: readonly ComparisonEconomicCandidate[],
  targetCurrency: string
): string | null {
  const comparable = candidates.filter(
    (c) =>
      c.eligibleForComparison &&
      c.currency === targetCurrency &&
      c.totalProcurementCost !== null &&
      Number.isFinite(c.totalProcurementCost)
  );
  if (comparable.length === 0) return null;
  let best = comparable[0];
  for (let i = 1; i < comparable.length; i++) {
    if (comparable[i].totalProcurementCost! < best.totalProcurementCost!) {
      best = comparable[i];
    }
  }
  return best.id;
}
