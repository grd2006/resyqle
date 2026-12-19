import { z } from "zod";
import {
  MEASUREMENT_UNITS,
  areUnitsCompatible,
  convertQuantity,
  normalizeUnitPrice,
  type MeasurementUnit,
} from "../domain/units.ts";

export const MATERIAL_CATEGORIES = [
  "Wood & Biomass",
  "Textiles & Fibers",
  "Metals",
  "Plastics & Polymers",
  "Paper & Packaging",
  "Agricultural Residues",
  "Glass & Ceramics",
  "Rubber & Elastomers",
  "Construction & Demolition",
  "Industrial Fluids",
  "Chemicals & Minerals",
  "Electronics & Electrical",
  "Other",
] as const;

export const CURRENCY_OPTIONS = ["USD", "INR", "EUR", "GBP"] as const;

export const GENERATION_FREQUENCIES = [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "annually",
  "batch",
  "one_time",
] as const;

export type GenerationFrequency = (typeof GENERATION_FREQUENCIES)[number];

export const GENERATION_FREQUENCY_LABELS: Readonly<
  Record<GenerationFrequency, string>
> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  annually: "Annually",
  batch: "Per batch",
  one_time: "One-time stock",
};

export const LISTING_STATUSES = [
  "draft",
  "active",
  "paused",
  "fulfilled",
  "archived",
] as const;

export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const REQUIREMENT_STATUSES = [
  "draft",
  "active",
  "paused",
  "fulfilled",
  "closed",
  "archived",
] as const;

export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

export const LISTING_DESCRIPTION_PLACEHOLDER =
  "Describe the source material, the process that generates this waste, its composition, physical condition, treatments, and any known contamination or limitations.";

export const LISTING_DESCRIPTION_EXAMPLE =
  "Pine wood sawdust generated during furniture cutting and sanding. Dry, untreated material with occasional small wood chips. No known paint or chemical contamination.";

export const DECIMAL_4_REGEX = /^\d+(?:\.\d{1,4})?$/;

/**
 * Parses a numeric textbox string strictly without allowing scientific notation
 * or negative signs when `allowZero` / precision checks apply.
 */
function parseNumericString(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !DECIMAL_4_REGEX.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

const optionalTrimmed = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .or(z.literal(""));

const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Select a valid 3-letter currency code.");

const unitSchema = z.enum(MEASUREMENT_UNITS);

const generationFrequencySchema = z
  .enum(GENERATION_FREQUENCIES)
  .optional()
  .or(z.literal(""));

const positiveQtyString = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine((val) => {
      const n = parseNumericString(val);
      return n !== null && n > 0;
    }, `${label} must be a positive number with up to 4 decimal places.`);

const nonNegativeQtyString = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine((val) => {
      const n = parseNumericString(val);
      return n !== null && n >= 0;
    }, `${label} must be 0 or greater with up to 4 decimal places.`);

const optionalNonNegativeString = (label: string) =>
  z
    .string()
    .trim()
    .refine((val) => {
      if (!val) return true;
      const n = parseNumericString(val);
      return n !== null && n >= 0;
    }, `${label} must be 0 or greater with up to 4 decimal places.`)
    .optional()
    .or(z.literal(""));

const optionalPositiveString = (label: string) =>
  z
    .string()
    .trim()
    .refine((val) => {
      if (!val) return true;
      const n = parseNumericString(val);
      return n !== null && n > 0;
    }, `${label} must be greater than 0 with up to 4 decimal places.`)
    .optional()
    .or(z.literal(""));

export const wasteListingFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Listing title must be at least 3 characters.")
      .max(140, "Listing title must be 140 characters or fewer."),
    materialName: z
      .string()
      .trim()
      .min(2, "Material name must be at least 2 characters.")
      .max(120, "Material name must be 120 characters or fewer."),
    materialCategory: z
      .string()
      .trim()
      .min(2, "Select a material category.")
      .max(80, "Material category must be 80 characters or fewer."),
    description: z
      .string()
      .trim()
      .min(10, "Provide a material description (at least 10 characters).")
      .max(4000, "Description must be 4,000 characters or fewer."),
    unit: unitSchema,
    availableQuantity: nonNegativeQtyString("Available stock quantity"),
    minimumOrderQuantity: positiveQtyString("Minimum order quantity"),
    estimatedGenerationQuantity: optionalNonNegativeString(
      "Estimated generation quantity"
    ),
    generationFrequency: generationFrequencySchema,
    pricePerUnit: nonNegativeQtyString("Price per unit"),
    currency: currencySchema,
    city: optionalTrimmed(100, "City"),
    stateRegion: optionalTrimmed(100, "State or region"),
    country: z
      .string()
      .trim()
      .min(2, "Country is required.")
      .max(100, "Country must be 100 characters or fewer."),
    status: z.enum(["draft", "active", "paused"]),
  })
  .superRefine((data, ctx) => {
    const hasEstQty =
      Boolean(data.estimatedGenerationQuantity) &&
      data.estimatedGenerationQuantity!.trim() !== "";
    if (hasEstQty && !data.generationFrequency) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Select how often this estimated quantity is generated.",
        path: ["generationFrequency"],
      });
    }
    if (data.status === "active") {
      const avail = parseNumericString(data.availableQuantity);
      const moq = parseNumericString(data.minimumOrderQuantity);
      if (avail !== null && moq !== null && avail < moq) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Available stock must be at least the minimum order quantity to publish. Save as draft if stock is currently below MOQ.",
          path: ["availableQuantity"],
        });
      }
    }
  });

export type WasteListingFormInput = z.infer<typeof wasteListingFormSchema>;

export const buyerRequirementFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Requirement title must be at least 3 characters.")
    .max(140, "Requirement title must be 140 characters or fewer."),
  requestedMaterial: z
    .string()
    .trim()
    .min(2, "Desired material must be at least 2 characters.")
    .max(120, "Desired material must be 120 characters or fewer."),
  materialCategory: optionalTrimmed(80, "Material category"),
  intendedApplication: z
    .string()
    .trim()
    .min(2, "Intended application is required.")
    .max(300, "Intended application must be 300 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(10, "Provide a requirement description (at least 10 characters).")
    .max(4000, "Description must be 4,000 characters or fewer."),
  requiredQuantity: positiveQtyString("Required quantity"),
  unit: unitSchema,
  targetPricePerUnit: optionalNonNegativeString("Target price per unit"),
  maxTotalBudget: optionalNonNegativeString("Maximum total budget"),
  currency: currencySchema,
  acceptableAlternativesText: optionalTrimmed(
    1000,
    "Acceptable alternatives"
  ),
  city: optionalTrimmed(100, "City"),
  stateRegion: optionalTrimmed(100, "State or region"),
  country: z
    .string()
    .trim()
    .min(2, "Country is required.")
    .max(100, "Country must be 100 characters or fewer."),
  maxDistanceKm: optionalPositiveString("Maximum distance"),
  status: z.enum(["draft", "active", "paused"]),
});

export type BuyerRequirementFormInput = z.infer<
  typeof buyerRequirementFormSchema
>;

/**
 * Escapes LIKE/ILIKE wildcard and PostgREST filter-syntax characters so user
 * search input can never inject wildcard or filter operators.
 */
export function sanitizeSearchQuery(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .trim()
    .slice(0, 100)
    .replace(/[%,()*\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type MarketplaceSort =
  | "recent"
  | "price_asc"
  | "price_desc"
  | "qty_desc"
  | "qty_asc";

export interface DemandFilterValidationInput {
  rawUnit: string;
  rawCurrency: string;
  rawMinQty: string;
  rawMaxQty: string;
  rawMinPrice: string;
  rawSort: string;
}

export interface DemandFilterValidationResult {
  error: string | null;
  unit: MeasurementUnit | "";
  currency: string;
  minRequiredQuantity: number | null;
  maxRequiredQuantity: number | null;
  minTargetPrice: number | null;
  sort: MarketplaceSort;
}

/**
 * Shared validation for Buyer Demand (reverse marketplace) filters and sorting.
 * Used identically by client-side form submission and server-side URL parsing
 * so invalid filter combinations are never silently ignored.
 */
export function validateDemandFilters(
  input: DemandFilterValidationInput
): DemandFilterValidationResult {
  const rawUnit = input.rawUnit.trim();
  const rawCurrency = input.rawCurrency.trim().toUpperCase();
  const rawMinQty = input.rawMinQty.trim();
  const rawMaxQty = input.rawMaxQty.trim();
  const rawMinPrice = input.rawMinPrice.trim();
  const rawSort = input.rawSort.trim();

  const unitValid =
    rawUnit === "" || (MEASUREMENT_UNITS as readonly string[]).includes(rawUnit);
  const unit: MeasurementUnit | "" =
    unitValid && rawUnit !== "" ? (rawUnit as MeasurementUnit) : "";

  const currencyValid = rawCurrency === "" || /^[A-Z]{3}$/.test(rawCurrency);
  const currency = currencyValid ? rawCurrency : "";

  const validSorts: readonly string[] = [
    "",
    "recent",
    "price_asc",
    "price_desc",
    "qty_desc",
    "qty_asc",
  ];
  const sort: MarketplaceSort =
    rawSort === "price_asc" ||
    rawSort === "price_desc" ||
    rawSort === "qty_desc" ||
    rawSort === "qty_asc"
      ? rawSort
      : "recent";

  let minRequiredQuantity: number | null = null;
  let maxRequiredQuantity: number | null = null;
  let minTargetPrice: number | null = null;
  let error: string | null = null;

  if (!unitValid) {
    error = "Select a valid measurement unit.";
  } else if (!currencyValid) {
    error = "Select a valid 3-letter currency code.";
  } else if (!validSorts.includes(rawSort)) {
    error = "Select a valid sort option.";
  }

  if (rawMinQty) {
    const parsed = parseNumericString(rawMinQty);
    if (parsed === null || parsed <= 0) {
      error ??=
        "Minimum demand quantity must be a positive number with up to 4 decimal places.";
    } else {
      minRequiredQuantity = parsed;
    }
  }

  if (rawMaxQty) {
    const parsed = parseNumericString(rawMaxQty);
    if (parsed === null || parsed <= 0) {
      error ??=
        "Maximum demand quantity must be a positive number with up to 4 decimal places.";
    } else {
      maxRequiredQuantity = parsed;
    }
  }

  if (
    !error &&
    (rawMinQty !== "" || rawMaxQty !== "") &&
    !unit
  ) {
    error =
      "Select a measurement unit before applying a demand quantity filter.";
  }

  if (
    !error &&
    minRequiredQuantity !== null &&
    maxRequiredQuantity !== null &&
    minRequiredQuantity > maxRequiredQuantity
  ) {
    error = "Minimum demand quantity cannot exceed maximum demand quantity.";
  }

  if (rawMinPrice) {
    const parsed = parseNumericString(rawMinPrice);
    if (parsed === null || parsed < 0) {
      error ??=
        "Minimum target price must be 0 or greater with up to 4 decimal places.";
    } else {
      minTargetPrice = parsed;
    }
  }

  if (!error && rawMinPrice !== "" && (!currency || !unit)) {
    error =
      "Select both a currency and a measurement unit before applying a minimum target price filter.";
  }

  if (!error && (sort === "qty_desc" || sort === "qty_asc") && !unit) {
    error = "Select a measurement unit before sorting by demand quantity.";
  }

  if (
    !error &&
    (sort === "price_desc" || sort === "price_asc") &&
    (!currency || !unit)
  ) {
    error =
      "Select both a currency and a measurement unit before sorting by target price.";
  }

  return {
    error,
    unit,
    currency,
    minRequiredQuantity,
    maxRequiredQuantity,
    minTargetPrice,
    sort,
  };
}

export function parseMarketplaceFilters(
  params: Record<string, string | string[] | undefined>,
  defaultView: "supply" | "demand"
) {
  const first = (key: string): string => {
    const v = params[key];
    return typeof v === "string"
      ? v.trim()
      : Array.isArray(v)
        ? (v[0] ?? "").trim()
        : "";
  };

  const rawView = first("view");
  const view: "supply" | "demand" =
    rawView === "supply" || rawView === "demand" ? rawView : defaultView;

  const q = sanitizeSearchQuery(first("q"));
  const category = first("category").slice(0, 80);
  const industry = first("industry").slice(0, 100);
  const location = sanitizeSearchQuery(first("location"));

  const rawUnit = first("unit");
  const unit: MeasurementUnit | "" = (
    MEASUREMENT_UNITS as readonly string[]
  ).includes(rawUnit)
    ? (rawUnit as MeasurementUnit)
    : "";

  const rawQty = first("qty");
  const qtyNum = rawQty ? parseNumericString(rawQty) : null;
  const requiredQuantity = qtyNum !== null && qtyNum > 0 ? qtyNum : null;

  const rawCurrency = first("currency").toUpperCase();
  const currency = /^[A-Z]{3}$/.test(rawCurrency) ? rawCurrency : "";

  const rawMaxPrice = first("maxPrice");
  const maxPriceNum = rawMaxPrice ? parseNumericString(rawMaxPrice) : null;
  const maxPrice = maxPriceNum !== null && maxPriceNum >= 0 ? maxPriceNum : null;

  const rawMinQty = first("minQty");
  const rawMaxQty = first("maxQty");
  const rawMinPrice = first("minPrice");
  const rawSort = first("sort");

  const demandCheck =
    view === "demand"
      ? validateDemandFilters({
          rawUnit,
          rawCurrency,
          rawMinQty,
          rawMaxQty,
          rawMinPrice,
          rawSort,
        })
      : null;

  const sort: MarketplaceSort =
    view === "demand" && demandCheck
      ? demandCheck.sort
      : rawSort === "price_asc" ||
          rawSort === "price_desc" ||
          rawSort === "qty_desc" ||
          rawSort === "qty_asc"
        ? rawSort
        : "recent";

  const rawPage = Number.parseInt(first("page"), 10);
  const page =
    Number.isFinite(rawPage) && rawPage >= 1 && rawPage <= 500 ? rawPage : 1;

  return {
    view,
    q,
    category,
    industry,
    location,
    unit,
    requiredQuantity,
    currency,
    maxPrice,
    minRequiredQuantity: demandCheck ? demandCheck.minRequiredQuantity : null,
    maxRequiredQuantity: demandCheck ? demandCheck.maxRequiredQuantity : null,
    minTargetPrice: demandCheck ? demandCheck.minTargetPrice : null,
    rawUnit,
    rawCurrency,
    rawMinQty,
    rawMaxQty,
    rawMinPrice,
    rawSort,
    demandFilterError: demandCheck ? demandCheck.error : null,
    sort,
    page,
  };
}

export type MarketplaceFilters = ReturnType<typeof parseMarketplaceFilters>;

export interface FilterableReverseRequirement {
  id: string;
  required_quantity: number;
  unit: MeasurementUnit;
  target_price_per_unit: number | null;
  currency: string;
  created_at: string;
  business: { industry: string } | null;
}

const NUMERIC_COMPARISON_EPSILON = 1e-9;

/**
 * Deterministically filters and sorts Buyer Demand requirements using
 * compatible unit conversions and normalized per-unit target prices.
 *
 * - Never compares incompatible unit dimensions or different currencies.
 * - Excludes requirements with null `target_price_per_unit` when `minTargetPrice` is active.
 * - Never inspects `max_total_budget` or buyer-private conventional baseline prices.
 * - Places null `target_price_per_unit` rows at the end when sorting by target price.
 */
export function filterAndSortReverseMarketplaceItems<
  T extends FilterableReverseRequirement,
>(items: readonly T[], filters: MarketplaceFilters): T[] {
  const hasMinQty = filters.minRequiredQuantity !== null;
  const hasMaxQty = filters.maxRequiredQuantity !== null;
  const hasQtyRange = hasMinQty || hasMaxQty;
  const hasMinPrice = filters.minTargetPrice !== null;

  const filtered = items.filter((item) => {
    if (filters.industry && item.business?.industry !== filters.industry) {
      return false;
    }

    if (hasQtyRange) {
      if (!filters.unit || !areUnitsCompatible(item.unit, filters.unit)) {
        return false;
      }
      const normalizedQty = convertQuantity(
        item.required_quantity,
        item.unit,
        filters.unit
      );
      if (
        hasMinQty &&
        normalizedQty + NUMERIC_COMPARISON_EPSILON < filters.minRequiredQuantity!
      ) {
        return false;
      }
      if (
        hasMaxQty &&
        normalizedQty - NUMERIC_COMPARISON_EPSILON > filters.maxRequiredQuantity!
      ) {
        return false;
      }
    }

    if (hasMinPrice) {
      if (!filters.currency || !filters.unit) return false;
      if (item.target_price_per_unit === null) return false;
      if (item.currency !== filters.currency) return false;
      if (!areUnitsCompatible(item.unit, filters.unit)) return false;
      const normalizedPrice = normalizeUnitPrice(
        item.target_price_per_unit,
        item.unit,
        filters.unit
      );
      if (
        normalizedPrice + NUMERIC_COMPARISON_EPSILON < filters.minTargetPrice!
      ) {
        return false;
      }
    }

    if (
      (filters.sort === "qty_asc" || filters.sort === "qty_desc") &&
      filters.unit &&
      !areUnitsCompatible(item.unit, filters.unit)
    ) {
      return false;
    }

    if (
      (filters.sort === "price_asc" || filters.sort === "price_desc") &&
      filters.currency &&
      filters.unit &&
      (item.currency !== filters.currency ||
        !areUnitsCompatible(item.unit, filters.unit))
    ) {
      return false;
    }

    return true;
  });

  const tieBreakRecent = (a: T, b: T): number => {
    if (a.created_at !== b.created_at) {
      return a.created_at < b.created_at ? 1 : -1;
    }
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  };

  if ((filters.sort === "qty_desc" || filters.sort === "qty_asc") && filters.unit) {
    const targetUnit = filters.unit;
    const dir = filters.sort === "qty_asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const diff =
        convertQuantity(a.required_quantity, a.unit, targetUnit) -
        convertQuantity(b.required_quantity, b.unit, targetUnit);
      if (Math.abs(diff) > NUMERIC_COMPARISON_EPSILON) {
        return diff * dir;
      }
      return tieBreakRecent(a, b);
    });
  }

  if (
    (filters.sort === "price_asc" || filters.sort === "price_desc") &&
    filters.currency &&
    filters.unit
  ) {
    const targetUnit = filters.unit;
    const dir = filters.sort === "price_asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const aNull = a.target_price_per_unit === null;
      const bNull = b.target_price_per_unit === null;
      if (aNull && bNull) return tieBreakRecent(a, b);
      if (aNull) return 1;
      if (bNull) return -1;
      const diff =
        normalizeUnitPrice(a.target_price_per_unit!, a.unit, targetUnit) -
        normalizeUnitPrice(b.target_price_per_unit!, b.unit, targetUnit);
      if (Math.abs(diff) > NUMERIC_COMPARISON_EPSILON) {
        return diff * dir;
      }
      return tieBreakRecent(a, b);
    });
  }

  return [...filtered].sort(tieBreakRecent);
}

export function toNumericValue(raw: string | undefined): number | null {
  if (!raw) return null;
  return parseNumericString(raw);
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: amount < 1 ? 4 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US", { maximumFractionDigits: 4 })}`;
  }
}

export function formatQuantity(qty: number, unit: MeasurementUnit): string {
  const formatted = qty.toLocaleString("en-US", {
    maximumFractionDigits: 4,
  });
  return `${formatted} ${unit}`;
}
