import { z } from "zod";
import { MEASUREMENT_UNITS } from "@/lib/domain/units";

export const measurementUnitSchema = z.enum(MEASUREMENT_UNITS);

export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO 4217 code (e.g. USD).");

export const positiveDecimalSchema = z
  .number()
  .finite()
  .positive("Value must be greater than zero.");

export const nonNegativeDecimalSchema = z
  .number()
  .finite()
  .min(0, "Value cannot be negative.");

export const yieldFractionSchema = z
  .number()
  .finite()
  .gt(0, "Yield fraction must be greater than 0.")
  .lte(1, "Yield fraction cannot exceed 1 (100%).");

export const EMBEDDING_DIMENSIONS = 768 as const;

export const embeddingVectorSchema = z
  .array(z.number().finite())
  .length(
    EMBEDDING_DIMENSIONS,
    `Embedding vector must contain exactly ${EMBEDDING_DIMENSIONS} dimensions.`
  );

export const procurementCostInputSchema = z.object({
  requiredUsableQuantity: positiveDecimalSchema,
  requiredUnit: measurementUnitSchema,
  pricePerListingUnit: nonNegativeDecimalSchema,
  listingUnit: measurementUnitSchema,
  currency: currencyCodeSchema,
  transportationCostTotal: nonNegativeDecimalSchema,
  processingCostTotal: nonNegativeDecimalSchema,
  usableYieldFraction: yieldFractionSchema.default(1),
  conventionalBaselineTotalCost: nonNegativeDecimalSchema.optional(),
  minimumOrderQuantity: positiveDecimalSchema.optional(),
  unreservedAvailableQuantity: nonNegativeDecimalSchema.optional(),
});
