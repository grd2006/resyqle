import { z } from "zod";
import {
  MEASUREMENT_UNITS,
  areUnitsCompatible,
  convertQuantity,
  normalizeToBaseUnit,
  roundToPrecision,
  type MeasurementDimension,
  type MeasurementUnit,
  getUnitDimension,
} from "../domain/units.ts";
import { parseStrictDecimal } from "./procurement.ts";

/**
 * Pure Phase 7 exchange validation, authorization action matrix,
 * safe DB error mapping, and impact aggregation helpers.
 * Free of `server-only` so both server modules and Node tests import directly.
 */

export const EXCHANGE_REQUEST_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "cancelled",
  "completed",
] as const;

export type ExchangeRequestStatus = (typeof EXCHANGE_REQUEST_STATUSES)[number];

export const EXCHANGE_REQUEST_STATUS_LABELS: Readonly<
  Record<ExchangeRequestStatus, string>
> = {
  pending: "Pending review",
  accepted: "Accepted (stock reserved)",
  rejected: "Rejected",
  cancelled: "Cancelled",
  completed: "Completed",
};

export const RESERVATION_STATUS_LABELS: Readonly<
  Record<"active" | "released" | "consumed", string>
> = {
  active: "Active hold",
  released: "Released",
  consumed: "Consumed on completion",
};

export const createExchangeRequestSchema = z
  .object({
    listingId: z.string().uuid("Select a valid listing."),
    requirementId: z.string().uuid().optional().or(z.literal("")),
    expectedPricePerUnit: z.number().finite().nonnegative(),
    expectedCurrency: z.string().trim().regex(/^[A-Z]{3}$/),
    requestedQuantity: z
      .string()
      .trim()
      .min(1, "Enter a required quantity."),
    requestedUnit: z.enum(MEASUREMENT_UNITS),
    yieldPercent: z.string().trim().default("100"),
    isUsableQuantity: z.boolean().default(true),
    estimatedTransportCost: z.string().trim().optional().or(z.literal("")),
    estimatedProcessingCost: z.string().trim().optional().or(z.literal("")),
    conventionalBaselinePricePerUsableListingUnit: z
      .string()
      .trim()
      .optional()
      .or(z.literal("")),
    message: z
      .string()
      .trim()
      .max(1000, "Message must be 1,000 characters or fewer.")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    const qty = parseStrictDecimal(data.requestedQuantity);
    if (qty === null || qty <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["requestedQuantity"],
        message: "Quantity must be a positive number (up to 4 decimal places).",
      });
    }

    const yieldPct = parseStrictDecimal(data.yieldPercent || "100");
    if (yieldPct === null || yieldPct <= 0 || yieldPct > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["yieldPercent"],
        message: "Yield must be greater than 0% and at most 100%.",
      });
    }

    for (const [field, label] of [
      ["estimatedTransportCost", "Transportation cost"],
      ["estimatedProcessingCost", "Processing cost"],
      [
        "conventionalBaselinePricePerUsableListingUnit",
        "Conventional benchmark price",
      ],
    ] as const) {
      const raw = (data[field] ?? "").trim();
      if (raw !== "") {
        const parsed = parseStrictDecimal(raw);
        if (parsed === null || parsed < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message: `${label} must be 0 or greater (up to 4 decimal places).`,
          });
        }
      }
    }
  });

export type CreateExchangeRequestInput = z.infer<
  typeof createExchangeRequestSchema
>;

export const updateBuyerBenchmarkSchema = z
  .object({
    exchangeRequestId: z.string().uuid(),
    conventionalBaselinePricePerUnit: z
      .string()
      .trim()
      .optional()
      .or(z.literal("")),
    actualTransportCost: z.string().trim().optional().or(z.literal("")),
    actualProcessingCost: z.string().trim().optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    for (const [field, label] of [
      ["conventionalBaselinePricePerUnit", "Conventional benchmark price"],
      ["actualTransportCost", "Actual transport cost"],
      ["actualProcessingCost", "Actual processing cost"],
    ] as const) {
      const raw = (data[field] ?? "").trim();
      if (raw !== "") {
        const parsed = parseStrictDecimal(raw);
        if (parsed === null || parsed < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [field],
            message: `${label} must be 0 or greater (up to 4 decimal places).`,
          });
        }
      }
    }
  });

export type UpdateBuyerBenchmarkInput = z.infer<
  typeof updateBuyerBenchmarkSchema
>;

/**
 * Computes which lifecycle actions are permitted for the current user's business
 * role and exchange request status, matching the deployed PostgreSQL RPCs exactly.
 */
export function getAvailableExchangeActions(params: {
  status: ExchangeRequestStatus;
  isProducerParticipant: boolean;
  isBuyerParticipant: boolean;
}): {
  canAccept: boolean;
  canReject: boolean;
  canCancel: boolean;
  canComplete: boolean;
  canEditBuyerBenchmark: boolean;
} {
  const { status, isProducerParticipant, isBuyerParticipant } = params;
  return {
    canAccept: isProducerParticipant && status === "pending",
    canReject: isProducerParticipant && status === "pending",
    canCancel:
      (isProducerParticipant || isBuyerParticipant) &&
      (status === "pending" || status === "accepted"),
    canComplete: isProducerParticipant && status === "accepted",
    canEditBuyerBenchmark: isBuyerParticipant,
  };
}

/**
 * Maps PostgreSQL / RPC errors into safe, user-facing messages without exposing
 * SQL, table internals, stack traces, or confidential details.
 */
export function mapExchangeRpcError(err: {
  code?: string | null;
  message?: string | null;
}): string {
  const code = err.code ?? "";
  const lower = (err.message ?? "").toLowerCase();

  if (lower.includes("cannot submit an exchange request against its own listing")) {
    return "You cannot submit an exchange request against your own business listing.";
  }
  if (lower.includes("insufficient unreserved stock") || lower.includes("does not satisfy moq")) {
    return "The requested gross quantity no longer satisfies this listing's MOQ and currently unreserved stock.";
  }
  if (lower.includes("incompatible measurement units")) {
    return "Selected measurement unit is incompatible with this listing's unit dimension.";
  }
  if (lower.includes("not active or not published") || lower.includes("listing is not active")) {
    return "This listing is no longer active or published.";
  }
  if (lower.includes("listing unit changed")) {
    return "The listing measurement unit changed after this request was created. Cancel and submit a new request.";
  }
  if (lower.includes("only pending exchange requests can be accepted")) {
    return "This request is no longer pending and cannot be accepted.";
  }
  if (lower.includes("only pending exchange requests can be rejected")) {
    return "This request is no longer pending and cannot be rejected.";
  }
  if (lower.includes("cannot be cancelled from status")) {
    return "This request can no longer be cancelled from its current status.";
  }
  if (lower.includes("only accepted exchange requests can be completed")) {
    return "Only accepted requests with an active reservation can be marked completed.";
  }
  if (lower.includes("active inventory reservation not found")) {
    return "No active inventory reservation was found for this request. Refresh and check its current status.";
  }
  if (code === "42501" || lower.includes("not authorized") || lower.includes("only producer") || lower.includes("only buyer") || lower.includes("only participating")) {
    return "You do not have permission to perform this action on this exchange.";
  }
  if (code === "P0002" || lower.includes("not found")) {
    return "The requested listing, requirement, or exchange record could not be found.";
  }
  if (code === "23514" || code === "22023") {
    return "This operation violates a current quantity, yield, status, or inventory integrity rule.";
  }
  return "Unable to complete this exchange operation right now. Please refresh and try again.";
}

/**
 * Helper converting a conventional benchmark price quoted per usable `sourceUnit`
 * into the equivalent price per usable `listingUnit` so RPC baseline math matches
 * the calculator exactly.
 */
export function convertBenchmarkPriceToListingUnit(
  pricePerSourceUnit: number,
  sourceUnit: MeasurementUnit,
  listingUnit: MeasurementUnit
): number {
  if (!areUnitsCompatible(sourceUnit, listingUnit)) {
    throw new Error(`Incompatible benchmark unit ${sourceUnit} vs ${listingUnit}.`);
  }
  const sourceUnitsPerListingUnit = convertQuantity(1, listingUnit, sourceUnit);
  return roundToPrecision(pricePerSourceUnit * sourceUnitsPerListingUnit, 4);
}

// ---------------------------------------------------------------------------
// Impact Aggregation Helpers (Completed-only, dimension & currency safe)
// ---------------------------------------------------------------------------

export interface ImpactSummaryRow {
  business_id: string;
  role: "producer" | "buyer";
  unit: MeasurementUnit;
  currency: string;
  completed_exchange_count: number;
  total_quantity_exchanged: number;
  total_material_value: number;
  total_estimated_buyer_savings: number | null;
}

export interface DimensionQuantityTotal {
  dimension: MeasurementDimension;
  baseUnit: MeasurementUnit;
  totalInBaseUnit: number;
  exchangeCount: number;
}

export interface CurrencyValueTotal {
  currency: string;
  totalMaterialValue: number;
  completedExchangeCount: number;
  totalEstimatedBuyerSavings: number | null;
}

/**
 * Aggregates completed exchange quantities separately per measurement dimension
 * (never summing kg + l + unit together!).
 */
export function groupImpactQuantitiesByDimension(
  rows: readonly Pick<
    ImpactSummaryRow,
    "unit" | "total_quantity_exchanged" | "completed_exchange_count"
  >[]
): DimensionQuantityTotal[] {
  const map = new Map<MeasurementDimension, DimensionQuantityTotal>();

  for (const row of rows) {
    const dim = getUnitDimension(row.unit);
    const normalized = normalizeToBaseUnit(row.total_quantity_exchanged, row.unit);
    const existing = map.get(dim);
    if (existing) {
      existing.totalInBaseUnit = roundToPrecision(
        existing.totalInBaseUnit + normalized.quantity,
        4
      );
      existing.exchangeCount += Number(row.completed_exchange_count);
    } else {
      map.set(dim, {
        dimension: dim,
        baseUnit: normalized.unit,
        totalInBaseUnit: roundToPrecision(normalized.quantity, 4),
        exchangeCount: Number(row.completed_exchange_count),
      });
    }
  }

  return [...map.values()].sort((a, b) =>
    a.dimension.localeCompare(b.dimension)
  );
}

/**
 * Aggregates completed transaction value and optional buyer savings separately
 * per currency (never mixing INR + USD without verified conversion!).
 * Keeps `totalEstimatedBuyerSavings` as `null` when no benchmark rows exist
 * (never turning missing benchmarks into zero savings).
 */
export function groupImpactValuesByCurrency(
  rows: readonly ImpactSummaryRow[]
): CurrencyValueTotal[] {
  const map = new Map<string, CurrencyValueTotal>();

  for (const row of rows) {
    const existing = map.get(row.currency);
    const hasSavings =
      row.total_estimated_buyer_savings !== null &&
      Number.isFinite(Number(row.total_estimated_buyer_savings));
    const savingsVal = hasSavings ? Number(row.total_estimated_buyer_savings) : 0;

    if (existing) {
      existing.totalMaterialValue = roundToPrecision(
        existing.totalMaterialValue + Number(row.total_material_value),
        4
      );
      existing.completedExchangeCount += Number(row.completed_exchange_count);
      if (hasSavings) {
        existing.totalEstimatedBuyerSavings = roundToPrecision(
          (existing.totalEstimatedBuyerSavings ?? 0) + savingsVal,
          4
        );
      }
    } else {
      map.set(row.currency, {
        currency: row.currency,
        totalMaterialValue: roundToPrecision(
          Number(row.total_material_value),
          4
        ),
        completedExchangeCount: Number(row.completed_exchange_count),
        totalEstimatedBuyerSavings: hasSavings
          ? roundToPrecision(savingsVal, 4)
          : null,
      });
    }
  }

  return [...map.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}
