import { z } from "zod";

export const INDUSTRY_OPTIONS = [
  "Furniture & Wood Manufacturing",
  "Textiles & Apparel",
  "Metal Fabrication & Metallurgy",
  "Plastics & Polymer Molding",
  "Paper, Cardboard & Packaging",
  "Food & Agricultural Processing",
  "Construction & Building Materials",
  "Automotive & Machinery",
  "Chemicals & Coatings",
  "Electronics & Electrical Manufacturing",
  "Bioenergy & Recycling",
  "Logistics & Warehousing",
  "Other",
] as const;

export const BUSINESS_TYPE_OPTIONS = [
  "Manufacturer",
  "Fabricator",
  "Processor",
  "Recycler / Reprocessor",
  "Distributor / Wholesaler",
  "Contractor / Builder",
  "Logistics / Warehouse",
  "Other",
] as const;

export type BusinessCapabilityChoice = "producer" | "buyer" | "both";

export function capabilityChoiceToFlags(choice: BusinessCapabilityChoice): {
  is_producer: boolean;
  is_buyer: boolean;
} {
  return {
    is_producer: choice === "producer" || choice === "both",
    is_buyer: choice === "buyer" || choice === "both",
  };
}

export function flagsToCapabilityChoice(
  isProducer: boolean,
  isBuyer: boolean
): BusinessCapabilityChoice {
  if (isProducer && isBuyer) return "both";
  if (isProducer) return "producer";
  return "buyer";
}

export function formatCapabilityLabel(
  isProducer: boolean,
  isBuyer: boolean
): string {
  if (isProducer && isBuyer) return "Producer & Buyer";
  if (isProducer) return "Waste Producer";
  if (isBuyer) return "Resource Buyer";
  return "Unassigned";
}

/**
 * Generates a database-valid slug matching `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
 */
export function slugifyBusinessName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return cleaned.length >= 2 ? cleaned : "resyqle-business";
}

export function parseListInput(raw: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const part of raw.split(/[\n,]+/)) {
    const value = part.trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(value.slice(0, 120));
    if (items.length >= 50) break;
  }
  return items;
}

const optionalHttpUrl = z
  .string()
  .trim()
  .max(300, "Website URL must be 300 characters or fewer.")
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Enter a full URL starting with https:// or http://." }
  )
  .optional()
  .or(z.literal(""));

const optionalEmail = z
  .string()
  .trim()
  .max(254, "Contact email must be 254 characters or fewer.")
  .refine((val) => !val || z.string().email().safeParse(val).success, {
    message: "Enter a valid contact email address.",
  })
  .optional()
  .or(z.literal(""));

export const businessRoleSchema = z.enum(["producer", "buyer", "both"]);

export const onboardingStep1Schema = z.object({
  roleChoice: businessRoleSchema,
});

export const onboardingStep2Schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Business name must be at least 2 characters.")
    .max(120, "Business name must be 120 characters or fewer."),
  industry: z
    .string()
    .trim()
    .min(2, "Select or enter an industry.")
    .max(100, "Industry must be 100 characters or fewer."),
  customIndustry: z
    .string()
    .trim()
    .max(100, "Custom industry must be 100 characters or fewer.")
    .optional()
    .or(z.literal("")),
  businessType: z
    .string()
    .trim()
    .min(2, "Select a business type.")
    .max(80, "Business type must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1,000 characters or fewer.")
    .optional()
    .or(z.literal("")),
  city: z
    .string()
    .trim()
    .max(100, "City must be 100 characters or fewer.")
    .optional()
    .or(z.literal("")),
  stateRegion: z
    .string()
    .trim()
    .max(100, "State or region must be 100 characters or fewer.")
    .optional()
    .or(z.literal("")),
  country: z
    .string()
    .trim()
    .min(2, "Country is required.")
    .max(100, "Country must be 100 characters or fewer."),
  postalCode: z
    .string()
    .trim()
    .max(24, "Postal code must be 24 characters or fewer.")
    .optional()
    .or(z.literal("")),
  websiteUrl: optionalHttpUrl,
});

export const onboardingStep3Schema = z.object({
  rawMaterialsText: z
    .string()
    .trim()
    .max(2000, "Raw materials list must be 2,000 characters or fewer.")
    .optional()
    .or(z.literal("")),
  operationalProcessesText: z
    .string()
    .trim()
    .max(2000, "Processes list must be 2,000 characters or fewer.")
    .optional()
    .or(z.literal("")),
  operationalNotes: z
    .string()
    .trim()
    .max(2000, "Business activities notes must be 2,000 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export const onboardingStep4Schema = z.object({
  contactEmail: optionalEmail,
  contactPhone: z
    .string()
    .trim()
    .max(40, "Phone number must be 40 characters or fewer.")
    .optional()
    .or(z.literal("")),
  streetAddress: z
    .string()
    .trim()
    .max(300, "Street address must be 300 characters or fewer.")
    .optional()
    .or(z.literal("")),
  publishProfile: z.boolean(),
  confirmPublicListing: z.boolean().refine((val) => val === true, {
    message: "Please confirm you understand which business details are public vs. private.",
  }),
});

export const businessOnboardingSchema = onboardingStep1Schema
  .merge(onboardingStep2Schema)
  .merge(onboardingStep3Schema)
  .merge(onboardingStep4Schema)
  .superRefine((data, ctx) => {
    if (
      data.industry === "Other" &&
      (!data.customIndustry || data.customIndustry.trim().length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Describe your industry when selecting Other.",
        path: ["customIndustry"],
      });
    }
  });

export type BusinessOnboardingInput = z.infer<typeof businessOnboardingSchema>;

export const personalProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name must be 120 characters or fewer."),
  jobTitle: z
    .string()
    .trim()
    .max(100, "Job title must be 100 characters or fewer.")
    .optional()
    .or(z.literal("")),
  phone: z
    .string()
    .trim()
    .max(40, "Phone number must be 40 characters or fewer.")
    .optional()
    .or(z.literal("")),
});

export const businessProfileUpdateSchema = onboardingStep2Schema
  .merge(onboardingStep3Schema)
  .extend({
    roleChoice: businessRoleSchema,
    contactEmail: optionalEmail,
    contactPhone: z
      .string()
      .trim()
      .max(40, "Phone number must be 40 characters or fewer.")
      .optional()
      .or(z.literal("")),
    streetAddress: z
      .string()
      .trim()
      .max(300, "Street address must be 300 characters or fewer.")
      .optional()
      .or(z.literal("")),
    isPublished: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (
      data.industry === "Other" &&
      (!data.customIndustry || data.customIndustry.trim().length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Describe your industry when selecting Other.",
        path: ["customIndustry"],
      });
    }
  });
