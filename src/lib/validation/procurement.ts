import { z } from "zod";
import {
  MEASUREMENT_UNITS,
  areUnitsCompatible,
  type MeasurementUnit,
} from "../domain/units.ts";
import { CURRENCY_OPTIONS } from "./marketplace.ts";

/**
 * Pure strict validation for the Phase 6 Procurement Cost Calculator.
 * Matches PostgreSQL numeric(18,4) precision bounds and rejects NaN, Infinity,
 * scientific notation, negative values, and incompatible dimensions.
 */
const MAX_NUMERIC_VALUE = 1e12;
const DECIMAL_4_REGEX = /^\d+(?:\.\d{1,4})?$/;

export function parseStrictDecimal(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !DECIMAL_4_REGEX.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num > MAX_NUMERIC_VALUE) return null;
  return num;
}

export const procurementCalculatorFormSchema = z
  .object({
    requiredUsableQuantity: z
      .string()
      .trim()
      .min(1, "Required usable quantity is required."),
    requiredUnit: z.enum(MEASUREMENT_UNITS),
    pricePerUnit: z
      .string()
      .trim()
      .min(1, "Material price per unit is required."),
    priceUnit: z.enum(MEASUREMENT_UNITS),
    currency: z.enum(CURRENCY_OPTIONS),
    yieldPercent: z
      .string()
      .trim()
      .min(1, "Yield percentage is required."),
    transportationCost: z.string().trim().default("0"),
    processingCost: z.string().trim().default("0"),
    conventionalBenchmarkPrice: z.string().trim().optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    const qty = parseStrictDecimal(data.requiredUsableQuantity);
    if (qty === null || qty <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["requiredUsableQuantity"],
        message: "Enter a positive quantity (up to 4 decimal places).",
      });
    }

    const price = parseStrictDecimal(data.pricePerUnit);
    if (price === null || price < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pricePerUnit"],
        message: "Enter a price of 0 or greater (up to 4 decimal places).",
      });
    }

    const yieldPct = parseStrictDecimal(data.yieldPercent);
    if (yieldPct === null || yieldPct <= 0 || yieldPct > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["yieldPercent"],
        message: "Yield must be greater than 0% and at most 100%.",
      });
    }

    const transportRaw = data.transportationCost.trim() || "0";
    const transport = parseStrictDecimal(transportRaw);
    if (transport === null || transport < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["transportationCost"],
        message: "Transportation cost must be 0 or greater (up to 4 decimals).",
      });
    }

    const procRaw = data.processingCost.trim() || "0";
    const proc = parseStrictDecimal(procRaw);
    if (proc === null || proc < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["processingCost"],
        message: "Processing cost must be 0 or greater (up to 4 decimals).",
      });
    }

    const benchRaw = (data.conventionalBenchmarkPrice ?? "").trim();
    if (benchRaw !== "") {
      const bench = parseStrictDecimal(benchRaw);
      if (bench === null || bench < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["conventionalBenchmarkPrice"],
          message:
            "Conventional benchmark price must be 0 or greater (up to 4 decimals).",
        });
      }
    }

    if (
      !areUnitsCompatible(
        data.requiredUnit as MeasurementUnit,
        data.priceUnit as MeasurementUnit
      )
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["requiredUnit"],
        message: `Incompatible units: cannot compare ${data.requiredUnit} with ${data.priceUnit}.`,
      });
    }
  });

export type ProcurementCalculatorFormValues = z.infer<
  typeof procurementCalculatorFormSchema
>;
