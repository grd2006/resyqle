import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  areUnitsCompatible,
  checkQuantityEligibility,
  convertQuantity,
  getCompatibleUnits,
} from "@/lib/domain/units";
import {
  filterAndSortReverseMarketplaceItems,
  type MarketplaceFilters,
} from "@/lib/validation/marketplace";
import type { Database } from "@/types/database.types";

/**
 * Centralized explicit column lists for marketplace tables.
 *
 * SECURITY (Phase 2.1):
 * NEVER use `.select("*")` on `businesses`, `waste_listings`, or
 * `buyer_requirements` — `created_by` and `conventional_baseline_price_per_unit`
 * are excluded from `authenticated` SELECT grants.
 */
export const WASTE_LISTING_COLUMNS =
  "id, business_id, material_id, material_name, material_category, title, description, unit, available_quantity, reserved_quantity, unreserved_quantity, minimum_order_quantity, estimated_generation_quantity, generation_frequency, price_per_unit, currency, city, state_region, country, status, is_synthetic, created_at, updated_at" as const;

export const BUYER_REQUIREMENT_COLUMNS =
  "id, business_id, material_id, title, requested_material, material_category, intended_application, description, required_quantity, unit, target_price_per_unit, max_total_budget, currency, acceptable_alternatives, city, state_region, country, max_distance_km, status, is_synthetic, created_at, updated_at" as const;

export const PUBLIC_BUSINESS_EMBED =
  "business:businesses!waste_listings_business_id_fkey(id, name, slug, industry, business_type, city, state_region, country, is_published)" as const;

export const PUBLIC_BUYER_EMBED =
  "business:businesses!buyer_requirements_business_id_fkey(id, name, slug, industry, business_type, city, state_region, country, is_published)" as const;

export interface EmbeddedPublicBusiness {
  id: string;
  name: string;
  slug: string;
  industry: string;
  business_type: string;
  city: string | null;
  state_region: string | null;
  country: string;
  is_published: boolean;
}

export type WasteListingRow = Omit<
  Database["public"]["Tables"]["waste_listings"]["Row"],
  "created_by" | "embedding" | "embedding_model" | "embedding_updated_at" | "latitude" | "longitude"
>;

export type BuyerRequirementRow = Omit<
  Database["public"]["Tables"]["buyer_requirements"]["Row"],
  | "created_by"
  | "conventional_baseline_price_per_unit"
  | "embedding"
  | "embedding_model"
  | "embedding_updated_at"
>;

export interface MarketplaceListing extends WasteListingRow {
  business: EmbeddedPublicBusiness | null;
}

export interface MarketplaceRequirement extends BuyerRequirementRow {
  business: EmbeddedPublicBusiness | null;
}

export const MARKETPLACE_PAGE_SIZE = 12;

function computeUnreserved(row: Pick<WasteListingRow, "available_quantity" | "reserved_quantity" | "unreserved_quantity">): number {
  if (typeof row.unreserved_quantity === "number" && Number.isFinite(row.unreserved_quantity)) {
    return row.unreserved_quantity;
  }
  return Math.max(0, row.available_quantity - row.reserved_quantity);
}

export async function getMyListings(
  businessId: string,
  options?: { q?: string; status?: string }
): Promise<WasteListingRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("waste_listings")
    .select(WASTE_LISTING_COLUMNS)
    .eq("business_id", businessId)
    .order("updated_at", { ascending: false })
    .limit(100);

  if (
    options?.status &&
    ["draft", "active", "paused", "fulfilled", "archived"].includes(options.status)
  ) {
    query = query.eq(
      "status",
      options.status as Database["public"]["Enums"]["listing_status"]
    );
  }

  if (options?.q) {
    const pattern = `%${options.q}%`;
    query = query.or(
      `title.ilike.${pattern},material_name.ilike.${pattern},material_category.ilike.${pattern}`
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error("Unable to load waste listings.");
  }
  return data ?? [];
}

export async function getMyListingById(
  id: string,
  businessId: string
): Promise<WasteListingRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("waste_listings")
    .select(WASTE_LISTING_COLUMNS)
    .eq("id", id)
    .eq("business_id", businessId)
    .maybeSingle();

  if (error) return null;
  return data;
}

export async function getMyRequirements(
  businessId: string,
  options?: { q?: string; status?: string }
): Promise<BuyerRequirementRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("buyer_requirements")
    .select(BUYER_REQUIREMENT_COLUMNS)
    .eq("business_id", businessId)
    .order("updated_at", { ascending: false })
    .limit(100);

  if (
    options?.status &&
    ["draft", "active", "paused", "fulfilled", "closed", "archived"].includes(
      options.status
    )
  ) {
    query = query.eq(
      "status",
      options.status as Database["public"]["Enums"]["requirement_status"]
    );
  }

  if (options?.q) {
    const pattern = `%${options.q}%`;
    query = query.or(
      `title.ilike.${pattern},requested_material.ilike.${pattern},intended_application.ilike.${pattern}`
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error("Unable to load buyer requirements.");
  }
  return data ?? [];
}

export async function getMyRequirementById(
  id: string,
  businessId: string
): Promise<BuyerRequirementRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("buyer_requirements")
    .select(BUYER_REQUIREMENT_COLUMNS)
    .eq("id", id)
    .eq("business_id", businessId)
    .maybeSingle();

  if (error) return null;
  return data;
}

export async function getPublicListingDetail(
  id: string
): Promise<MarketplaceListing | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("waste_listings")
    .select(`${WASTE_LISTING_COLUMNS}, ${PUBLIC_BUSINESS_EMBED}`)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as MarketplaceListing;
}

export async function getPublicRequirementDetail(
  id: string
): Promise<MarketplaceRequirement | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("buyer_requirements")
    .select(`${BUYER_REQUIREMENT_COLUMNS}, ${PUBLIC_BUYER_EMBED}`)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as MarketplaceRequirement;
}

export async function searchSupplyMarketplace(
  filters: MarketplaceFilters,
  _currentBusinessId: string
): Promise<{
  items: MarketplaceListing[];
  total: number;
  hasMore: boolean;
}> {
  void _currentBusinessId;
  const supabase = await createClient();
  const hasQtyFilter =
    filters.requiredQuantity !== null && Boolean(filters.unit);

  // Price sorting is only meaningful when filtered to a single currency AND unit
  // (or default recent order otherwise).
  const canPriceSort = Boolean(filters.currency) && Boolean(filters.unit);
  const canQtySort = Boolean(filters.unit);

  // Fetch bounded batch (up to 100 when applying deterministic dimension-safe
  // quantity/industry filtering in memory, otherwise exact paginated range).
  const selectClause = `${WASTE_LISTING_COLUMNS}, ${PUBLIC_BUSINESS_EMBED}`;
  let query = supabase
    .from("waste_listings")
    .select(selectClause, { count: "exact" })
    .eq("status", "active");

  if (filters.q) {
    const pattern = `%${filters.q}%`;
    query = query.or(
      `title.ilike.${pattern},material_name.ilike.${pattern},description.ilike.${pattern}`
    );
  }
  if (filters.category) {
    query = query.eq("material_category", filters.category);
  }
  if (filters.location) {
    const loc = `%${filters.location}%`;
    query = query.or(
      `city.ilike.${loc},state_region.ilike.${loc},country.ilike.${loc}`
    );
  }
  if (filters.currency) {
    query = query.eq("currency", filters.currency);
  }
  if (filters.maxPrice !== null && filters.currency) {
    query = query.lte("price_per_unit", filters.maxPrice);
  }
  // Exact unit filter only when NOT doing cross-unit compatible quantity check.
  if (filters.unit && !hasQtyFilter) {
    query = query.eq("unit", filters.unit);
  }

  if (filters.sort === "price_asc" && canPriceSort) {
    query = query.order("price_per_unit", { ascending: true });
  } else if (filters.sort === "price_desc" && canPriceSort) {
    query = query.order("price_per_unit", { ascending: false });
  } else if (filters.sort === "qty_desc" && canQtySort) {
    query = query.order("unreserved_quantity", { ascending: false });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  const needsPostFilter = hasQtyFilter || Boolean(filters.industry);
  if (needsPostFilter) {
    const { data, error } = await query.limit(100);
    if (error) {
      throw new Error("Unable to load supply marketplace listings.");
    }
    let filtered = ((data ?? []) as unknown as MarketplaceListing[]).filter(
      (item) => {
        if (
          filters.industry &&
          item.business?.industry !== filters.industry
        ) {
          return false;
        }
        if (hasQtyFilter && filters.unit && filters.requiredQuantity !== null) {
          const eligibility = checkQuantityEligibility({
            requiredQuantity: filters.requiredQuantity,
            requiredUnit: filters.unit,
            minimumOrderQuantity: item.minimum_order_quantity,
            unreservedAvailableQuantity: computeUnreserved(item),
            listingUnit: item.unit,
          });
          return eligibility.eligible;
        }
        return true;
      }
    );

    // Normalized sorting when cross-unit quantity eligibility filter is active
    if (filters.sort === "qty_desc" && filters.unit) {
      const targetUnit = filters.unit;
      filtered = [...filtered].sort((a, b) => {
        if (!areUnitsCompatible(a.unit, targetUnit) || !areUnitsCompatible(b.unit, targetUnit)) {
          return 0;
        }
        return (
          convertQuantity(computeUnreserved(b), b.unit, targetUnit) -
          convertQuantity(computeUnreserved(a), a.unit, targetUnit)
        );
      });
    } else if (
      (filters.sort === "price_asc" || filters.sort === "price_desc") &&
      canPriceSort &&
      filters.unit
    ) {
      // Normalize price per 1 `targetUnit` so $/kg and $/t compare accurately.
      const targetUnit = filters.unit;
      const dir = filters.sort === "price_asc" ? 1 : -1;
      filtered = [...filtered].sort((a, b) => {
        if (!areUnitsCompatible(a.unit, targetUnit) || !areUnitsCompatible(b.unit, targetUnit)) {
          return 0;
        }
        const aUnitsPerTarget = convertQuantity(1, targetUnit, a.unit);
        const bUnitsPerTarget = convertQuantity(1, targetUnit, b.unit);
        const aPriceNorm = a.price_per_unit * aUnitsPerTarget;
        const bPriceNorm = b.price_per_unit * bUnitsPerTarget;
        return (aPriceNorm - bPriceNorm) * dir;
      });
    }

    const total = filtered.length;
    const start = (filters.page - 1) * MARKETPLACE_PAGE_SIZE;
    const items = filtered.slice(start, start + MARKETPLACE_PAGE_SIZE);
    return {
      items,
      total,
      hasMore: start + items.length < total,
    };
  }

  const from = (filters.page - 1) * MARKETPLACE_PAGE_SIZE;
  const to = from + MARKETPLACE_PAGE_SIZE - 1;
  const { data, count, error } = await query.range(from, to);

  if (error) {
    throw new Error("Unable to load supply marketplace listings.");
  }

  const items = (data ?? []) as unknown as MarketplaceListing[];
  const total = count ?? items.length;
  return {
    items,
    total,
    hasMore: from + items.length < total,
  };
}

const REVERSE_SCAN_BATCH_SIZE = 500;
const REVERSE_MAX_SCAN_ROWS = 5000;

export async function searchReverseMarketplace(
  filters: MarketplaceFilters
): Promise<{
  items: MarketplaceRequirement[];
  total: number;
  hasMore: boolean;
  isTruncated: boolean;
  scannedCount: number;
}> {
  if (filters.demandFilterError) {
    return {
      items: [],
      total: 0,
      hasMore: false,
      isTruncated: false,
      scannedCount: 0,
    };
  }

  const supabase = await createClient();
  const selectClause = `${BUYER_REQUIREMENT_COLUMNS}, ${PUBLIC_BUYER_EMBED}`;

  const hasQtyRange =
    filters.minRequiredQuantity !== null ||
    filters.maxRequiredQuantity !== null;
  const hasMinPrice = filters.minTargetPrice !== null;
  const isQtySort = filters.sort === "qty_desc" || filters.sort === "qty_asc";
  const isPriceSort =
    filters.sort === "price_asc" || filters.sort === "price_desc";
  const useCompatibleUnits =
    Boolean(filters.unit) && (hasQtyRange || hasMinPrice || isQtySort || isPriceSort);

  const buildBaseQuery = () => {
    let q = supabase
      .from("buyer_requirements")
      .select(selectClause, { count: "exact" })
      .eq("status", "active");

    if (filters.q) {
      const pattern = `%${filters.q}%`;
      q = q.or(
        `title.ilike.${pattern},requested_material.ilike.${pattern},intended_application.ilike.${pattern},description.ilike.${pattern}`
      );
    }
    if (filters.category) {
      q = q.eq("material_category", filters.category);
    }
    if (filters.location) {
      const loc = `%${filters.location}%`;
      q = q.or(
        `city.ilike.${loc},state_region.ilike.${loc},country.ilike.${loc}`
      );
    }
    if (filters.currency) {
      q = q.eq("currency", filters.currency);
    }
    if (filters.unit) {
      if (useCompatibleUnits) {
        q = q.in("unit", getCompatibleUnits(filters.unit));
      } else {
        q = q.eq("unit", filters.unit);
      }
    }
    if (hasMinPrice) {
      q = q.not("target_price_per_unit", "is", null);
    }

    return q
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  };

  const needsPostFilterOrSort =
    Boolean(filters.industry) ||
    hasQtyRange ||
    hasMinPrice ||
    isQtySort ||
    isPriceSort;

  if (needsPostFilterOrSort) {
    const scanned: MarketplaceRequirement[] = [];
    let dbCount: number | null = null;
    let offset = 0;

    while (offset < REVERSE_MAX_SCAN_ROWS) {
      const upper = Math.min(
        offset + REVERSE_SCAN_BATCH_SIZE - 1,
        REVERSE_MAX_SCAN_ROWS - 1
      );
      const { data, count, error } = await buildBaseQuery().range(offset, upper);
      if (error) {
        throw new Error("Unable to load buyer requirements.");
      }
      if (dbCount === null && typeof count === "number") {
        dbCount = count;
      }
      const batch = (data ?? []) as unknown as MarketplaceRequirement[];
      scanned.push(...batch);
      if (batch.length < upper - offset + 1) {
        break;
      }
      if (dbCount !== null && scanned.length >= dbCount) {
        break;
      }
      offset = upper + 1;
    }

    const isTruncated = dbCount !== null && dbCount > scanned.length;
    const filtered = filterAndSortReverseMarketplaceItems(scanned, filters);
    const total = filtered.length;
    const start = (filters.page - 1) * MARKETPLACE_PAGE_SIZE;
    const items = filtered.slice(start, start + MARKETPLACE_PAGE_SIZE);

    return {
      items,
      total,
      hasMore: start + items.length < total,
      isTruncated,
      scannedCount: scanned.length,
    };
  }

  const from = (filters.page - 1) * MARKETPLACE_PAGE_SIZE;
  const to = from + MARKETPLACE_PAGE_SIZE - 1;
  const { data, count, error } = await buildBaseQuery().range(from, to);

  if (error) {
    throw new Error("Unable to load buyer requirements.");
  }

  const items = (data ?? []) as unknown as MarketplaceRequirement[];
  const total = count ?? items.length;
  return {
    items,
    total,
    hasMore: from + items.length < total,
    isTruncated: false,
    scannedCount: items.length,
  };
}
