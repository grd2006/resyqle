import { z } from "zod";
import { MATERIAL_CATEGORIES } from "../validation/marketplace.ts";
import { MEASUREMENT_UNITS } from "../domain/units.ts";

/**
 * Shared Zod schemas & strict field bounds for Phase 5 AI pipelines.
 * NOTE: Free of `server-only` so both server modules and Node unit tests can import directly.
 */

const boundedText = (min: number, max: number) => z.string().trim().min(min).max(max);
const boundedList = (minItems: number, maxItems: number, maxLen = 280) =>
  z.array(boundedText(2, maxLen)).min(minItems).max(maxItems);

export const wasteSuggestionSchema = z.object({
  materialName: boundedText(2, 120),
  suggestedCategory: z.enum(MATERIAL_CATEGORIES),
  generatingProcess: boundedText(5, 360),
  whyGenerated: boundedText(10, 600),
  hypotheticalCondition: boundedText(5, 420),
  potentialApplications: boundedList(1, 6, 260),
  potentialIndustries: boundedList(1, 6, 140),
  processingRequirements: boundedList(1, 6, 280),
  contaminationAndSafetyNotes: boundedList(1, 6, 300),
  suggestedListingDescription: boundedText(20, 1200),
  verificationChecklist: boundedList(1, 6, 260),
});

export const wasteDiscoveryOutputSchema = z.object({
  suggestions: z.array(wasteSuggestionSchema).min(3).max(6),
  disclaimer: boundedText(10, 600),
});

export type WasteSuggestion = z.infer<typeof wasteSuggestionSchema>;
export type WasteDiscoveryOutput = z.infer<typeof wasteDiscoveryOutputSchema>;

export const resourceCandidateSchema = z.object({
  materialName: boundedText(2, 120),
  suggestedCategory: z.enum(MATERIAL_CATEGORIES),
  functionalProperties: boundedList(1, 6, 240),
  applicationFit: boundedText(10, 600),
  typicalSourceIndustries: boundedList(1, 6, 140),
  potentialWasteOrigins: boundedList(1, 6, 260),
  processingRequirements: boundedList(1, 6, 280),
  compatibilityLimitations: boundedList(1, 6, 280),
  testingAndVerification: boundedList(1, 6, 280),
  safetyConsiderations: boundedList(1, 6, 280),
});

export const resourceDiscoveryOutputSchema = z.object({
  candidates: z.array(resourceCandidateSchema).min(3).max(6),
  disclaimer: boundedText(10, 600),
});

export type ResourceCandidate = z.infer<typeof resourceCandidateSchema>;
export type ResourceDiscoveryOutput = z.infer<
  typeof resourceDiscoveryOutputSchema
>;

export const substitutionAlternativeSchema = z.object({
  alternativeMaterial: boundedText(2, 120),
  suggestedCategory: z.enum(MATERIAL_CATEGORIES),
  functionalSimilarities: boundedList(1, 6, 260),
  importantDifferences: boundedList(1, 6, 260),
  suitableApplications: boundedList(1, 6, 240),
  unsuitableApplications: boundedList(1, 6, 260),
  requiredProcessing: boundedList(1, 6, 280),
  tradeOffs: boundedList(1, 6, 280),
  testingRequirements: boundedList(1, 6, 280),
  maySourceFromIndustrialWaste: z.boolean(),
  wasteSourceNotes: boundedText(5, 420),
});

export const materialSubstitutionOutputSchema = z.object({
  alternatives: z.array(substitutionAlternativeSchema).min(3).max(5),
  safetyCriticalNotice: boundedText(10, 600),
  disclaimer: boundedText(10, 600),
});

export type SubstitutionAlternative = z.infer<
  typeof substitutionAlternativeSchema
>;
export type MaterialSubstitutionOutput = z.infer<
  typeof materialSubstitutionOutputSchema
>;

// ---------------------------------------------------------------------------
// Input validation schemas for user-submitted AI requests
// ---------------------------------------------------------------------------

const DECIMAL_4_REGEX = /^\d+(?:\.\d{1,4})?$/;

const optionalPositiveDecimal = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || (DECIMAL_4_REGEX.test(v) && Number(v) > 0),
    "Must be a positive number with up to 4 decimal places."
  )
  .optional()
  .or(z.literal(""));

const optionalNonNegativeDecimal = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || (DECIMAL_4_REGEX.test(v) && Number(v) >= 0),
    "Must be 0 or greater with up to 4 decimal places."
  )
  .optional()
  .or(z.literal(""));

export const wasteDiscoveryInputSchema = z.object({
  industry: boundedText(2, 100),
  businessType: boundedText(2, 100),
  businessActivity: boundedText(10, 1200),
  rawMaterials: boundedText(2, 1000),
  processes: boundedText(2, 1000),
  additionalContext: z.string().trim().max(1000).optional().or(z.literal("")),
  aiNoticeAccepted: z.literal(true, {
    message:
      "Confirm the external AI processing notice before running discovery.",
  }),
});

export type WasteDiscoveryInput = z.infer<typeof wasteDiscoveryInputSchema>;

export const resourceDiscoveryInputSchema = z
  .object({
    sourceRequirementId: z.string().uuid().optional().or(z.literal("")),
    industry: boundedText(2, 100),
    businessActivity: z.string().trim().max(1000).optional().or(z.literal("")),
    processes: z.string().trim().max(800).optional().or(z.literal("")),
    intendedApplication: boundedText(5, 600),
    functionalRequirements: boundedText(5, 1000),
    currentMaterial: z.string().trim().max(140).optional().or(z.literal("")),
    requiredQuantity: optionalPositiveDecimal,
    unit: z.enum(MEASUREMENT_UNITS).optional().or(z.literal("")),
    targetPricePerUnit: optionalNonNegativeDecimal,
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^([A-Z]{3})?$/, "Select a valid 3-letter currency code.")
      .optional()
      .or(z.literal("")),
    aiNoticeAccepted: z.literal(true, {
      message:
        "Confirm the external AI processing notice before running discovery.",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.requiredQuantity && data.requiredQuantity.trim() && !data.unit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["unit"],
        message: "Select a measurement unit when specifying required quantity.",
      });
    }
    if (
      data.targetPricePerUnit &&
      data.targetPricePerUnit.trim() &&
      (!data.currency || !data.unit)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currency"],
        message:
          "Select both currency and unit when specifying a target price.",
      });
    }
  });

export type ResourceDiscoveryInput = z.infer<
  typeof resourceDiscoveryInputSchema
>;

export const materialSubstitutionInputSchema = z
  .object({
    sourceRequirementId: z.string().uuid().optional().or(z.literal("")),
    sourceListingId: z.string().uuid().optional().or(z.literal("")),
    originalMaterial: boundedText(2, 140),
    intendedApplication: boundedText(5, 600),
    functionalRequirements: boundedText(5, 1200),
    restrictions: z.string().trim().max(800).optional().or(z.literal("")),
    safetyCritical: z.boolean().default(false),
    requiredQuantity: optionalPositiveDecimal,
    unit: z.enum(MEASUREMENT_UNITS).optional().or(z.literal("")),
    targetPricePerUnit: optionalNonNegativeDecimal,
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^([A-Z]{3})?$/, "Select a valid 3-letter currency code.")
      .optional()
      .or(z.literal("")),
    aiNoticeAccepted: z.literal(true, {
      message:
        "Confirm the external AI processing notice before generating alternatives.",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.requiredQuantity && data.requiredQuantity.trim() && !data.unit) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["unit"],
        message: "Select a measurement unit when specifying required quantity.",
      });
    }
    if (
      data.targetPricePerUnit &&
      data.targetPricePerUnit.trim() &&
      (!data.currency || !data.unit)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currency"],
        message:
          "Select both currency and unit when specifying a target price.",
      });
    }
  });

export type MaterialSubstitutionInput = z.infer<
  typeof materialSubstitutionInputSchema
>;
