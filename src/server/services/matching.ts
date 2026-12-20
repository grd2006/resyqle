import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { getConfiguredEmbeddingModelId } from "@/lib/ai/config";
import { generateEmbedding } from "@/lib/ai/embed-client";
import {
  buildBuyerRequirementEmbeddingText,
  buildQueryEmbeddingText,
  buildWasteListingEmbeddingText,
} from "@/lib/ai/embeddings";
import {
  checkQuantityEligibility,
  convertQuantity,
  type MeasurementUnit,
} from "@/lib/domain/units";
import {
  BUYER_REQUIREMENT_COLUMNS,
  PUBLIC_BUSINESS_EMBED,
  PUBLIC_BUYER_EMBED,
  WASTE_LISTING_COLUMNS,
  type MarketplaceListing,
  type MarketplaceRequirement,
} from "@/lib/db/marketplace";
import { sanitizeSearchQuery } from "@/lib/validation/marketplace";

export interface SmartListingMatch {
  listingId: string;
  businessId: string;
  businessName: string;
  businessIndustry: string;
  title: string;
  materialName: string;
  materialCategory: string;
  location: string;
  unit: MeasurementUnit;
  availableQuantity: number;
  unreservedQuantity: number;
  minimumOrderQuantity: number;
  pricePerUnit: number;
  currency: string;
  similarity: number | null;
  matchSource: "hybrid" | "deterministic";
  normalizedRequiredQuantity: number;
  explanation: string;
}

export interface SmartRequirementMatch {
  requirementId: string;
  businessId: string;
  businessName: string;
  businessIndustry: string;
  title: string;
  requestedMaterial: string;
  materialCategory: string | null;
  intendedApplication: string;
  location: string;
  requiredQuantity: number;
  unit: MeasurementUnit;
  targetPricePerUnit: number | null;
  currency: string;
  similarity: number | null;
  matchSource: "hybrid" | "deterministic";
  normalizedRequiredQuantityInListingUnit: number;
  explanation: string;
}

export interface MatchRunResult<T> {
  items: T[];
  retrievalMode: "hybrid" | "deterministic";
  embeddingModel: string;
  embeddedCount: number;
  totalActiveCount: number;
  boundedCandidateLimit: number | null;
  notice: string | null;
}

function formatLocation(city: string | null, region: string | null, country: string): string {
  return [city, region, country].filter(Boolean).join(", ");
}

function extractKeywords(parts: Array<string | null | undefined>, max = 5): string[] {
  const stop = new Set([
    "from", "with", "that", "this", "used", "into", "over", "under", "very",
    "good", "high", "low", "material", "materials", "waste", "seeking", "need",
    "needed", "clean", "grade", "type", "industrial", "business", "looking",
  ]);
  const tokens = parts
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((t) => sanitizeSearchQuery(t))
    .filter((t) => t.length >= 3 && !stop.has(t));
  return [...new Set(tokens)].slice(0, max);
}

/**
 * Retrieves real published cross-business waste listings matching AI-discovered
 * material terms. Applies deterministic MOQ/stock eligibility whenever quantity
 * and unit are supplied; otherwise marks results as needing quantity verification.
 */
export async function findLiveListingsForTerms(
  supabase: SupabaseClient<Database>,
  currentBusinessId: string,
  terms: Array<{ materialName: string; category?: string }>,
  options?: {
    requiredQuantity?: number | null;
    unit?: MeasurementUnit | "";
    currency?: string;
    maxPricePerUnit?: number | null;
    limit?: number;
  }
): Promise<Array<MarketplaceListing & { eligibilityLabel: string; eligible: boolean | null }>> {
  const keywords = extractKeywords(
    terms.map((t) => t.materialName),
    6
  );
  const categories = [
    ...new Set(terms.map((t) => t.category).filter(Boolean) as string[]),
  ];
  if (keywords.length === 0 && categories.length === 0) return [];

  let query = supabase
    .from("waste_listings")
    .select(`${WASTE_LISTING_COLUMNS}, ${PUBLIC_BUSINESS_EMBED}`)
    .eq("status", "active")
    .neq("business_id", currentBusinessId);

  const orParts: string[] = [];
  for (const kw of keywords) {
    orParts.push(`title.ilike.%${kw}%`, `material_name.ilike.%${kw}%`);
  }
  for (const cat of categories.slice(0, 4)) {
    const safeCat = sanitizeSearchQuery(cat);
    if (safeCat) orParts.push(`material_category.eq.${safeCat}`);
  }
  if (orParts.length > 0) {
    query = query.or(orParts.join(","));
  }
  if (options?.currency) {
    query = query.eq("currency", options.currency);
  }
  if (
    options?.maxPricePerUnit !== null &&
    options?.maxPricePerUnit !== undefined &&
    options?.currency
  ) {
    query = query.lte("price_per_unit", options.maxPricePerUnit);
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(40);
  if (error || !data) return [];

  const rows = data as unknown as MarketplaceListing[];
  const results: Array<
    MarketplaceListing & { eligibilityLabel: string; eligible: boolean | null }
  > = [];

  for (const item of rows) {
    if (item.business && !item.business.is_published) continue;
    const unreserved =
      typeof item.unreserved_quantity === "number"
        ? item.unreserved_quantity
        : Math.max(0, item.available_quantity - item.reserved_quantity);

    if (unreserved < item.minimum_order_quantity) continue;

    if (options?.requiredQuantity && options?.unit) {
      const check = checkQuantityEligibility({
        requiredQuantity: options.requiredQuantity,
        requiredUnit: options.unit,
        minimumOrderQuantity: item.minimum_order_quantity,
        unreservedAvailableQuantity: unreserved,
        listingUnit: item.unit,
      });
      if (!check.eligible) continue;
      results.push({
        ...item,
        eligible: true,
        eligibilityLabel: `Eligible for ${options.requiredQuantity} ${options.unit}`,
      });
    } else {
      results.push({
        ...item,
        eligible: null,
        eligibilityLabel: "Needs quantity verification",
      });
    }
  }

  return results.slice(0, options?.limit ?? 8);
}

/**
 * Retrieves real published cross-business buyer requirements matching confirmed
 * producer waste streams. Applies strict quantity eligibility when stock/MOQ
 * information is supplied.
 */
export async function findLiveRequirementsForTerms(
  supabase: SupabaseClient<Database>,
  currentBusinessId: string,
  terms: Array<{ materialName: string; category?: string }>,
  options?: {
    listingUnit?: MeasurementUnit;
    minimumOrderQuantity?: number | null;
    unreservedQuantity?: number | null;
    limit?: number;
  }
): Promise<Array<MarketplaceRequirement & { eligibilityLabel: string; eligible: boolean | null }>> {
  const keywords = extractKeywords(
    terms.map((t) => t.materialName),
    6
  );
  const categories = [
    ...new Set(terms.map((t) => t.category).filter(Boolean) as string[]),
  ];
  if (keywords.length === 0 && categories.length === 0) return [];

  let query = supabase
    .from("buyer_requirements")
    .select(`${BUYER_REQUIREMENT_COLUMNS}, ${PUBLIC_BUYER_EMBED}`)
    .eq("status", "active")
    .neq("business_id", currentBusinessId);

  const orParts: string[] = [];
  for (const kw of keywords) {
    orParts.push(
      `title.ilike.%${kw}%`,
      `requested_material.ilike.%${kw}%`,
      `intended_application.ilike.%${kw}%`
    );
  }
  for (const cat of categories.slice(0, 4)) {
    const safeCat = sanitizeSearchQuery(cat);
    if (safeCat) orParts.push(`material_category.eq.${safeCat}`);
  }
  if (orParts.length > 0) {
    query = query.or(orParts.join(","));
  }

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(40);
  if (error || !data) return [];

  const rows = data as unknown as MarketplaceRequirement[];
  const results: Array<
    MarketplaceRequirement & { eligibilityLabel: string; eligible: boolean | null }
  > = [];

  for (const item of rows) {
    if (item.business && !item.business.is_published) continue;
    if (
      options?.listingUnit &&
      options?.minimumOrderQuantity !== null &&
      options?.minimumOrderQuantity !== undefined &&
      options?.unreservedQuantity !== null &&
      options?.unreservedQuantity !== undefined
    ) {
      const check = checkQuantityEligibility({
        requiredQuantity: item.required_quantity,
        requiredUnit: item.unit,
        minimumOrderQuantity: options.minimumOrderQuantity,
        unreservedAvailableQuantity: options.unreservedQuantity,
        listingUnit: options.listingUnit,
      });
      if (!check.eligible) continue;
      results.push({
        ...item,
        eligible: true,
        eligibilityLabel: `Fits MOQ & stock (${item.required_quantity} ${item.unit})`,
      });
    } else {
      results.push({
        ...item,
        eligible: null,
        eligibilityLabel: "Potential demand — quantity verification required",
      });
    }
  }

  return results.slice(0, options?.limit ?? 8);
}

/**
 * Buyer-to-Producer Smart Matching.
 * Uses `match_waste_listings_semantic` RPC when embeddings and AI are available,
 * enforces strict MOQ/unreserved-stock/unit/own-business rules, and persists
 * eligible pairs sparsely to `public.matches`.
 */
export async function findMatchesForRequirement(
  supabase: SupabaseClient<Database>,
  businessId: string,
  requirementId: string
): Promise<MatchRunResult<SmartListingMatch>> {
  const { data: req, error: reqErr } = await supabase
    .from("buyer_requirements")
    .select(BUYER_REQUIREMENT_COLUMNS)
    .eq("id", requirementId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (reqErr || !req) {
    throw new Error("Buyer requirement not found or unauthorized.");
  }

  const embeddingModel = getConfiguredEmbeddingModelId();
  const [totalActiveRes, embeddedActiveRes] = await Promise.all([
    supabase
      .from("waste_listings")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .neq("business_id", businessId),
    supabase
      .from("waste_listings")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .neq("business_id", businessId)
      .eq("embedding_model", embeddingModel)
      .not("embedding", "is", null),
  ]);

  const totalActiveCount = totalActiveRes.count ?? 0;
  const embeddedCount = embeddedActiveRes.count ?? 0;

  let retrievalMode: "hybrid" | "deterministic" = "deterministic";
  let notice: string | null = null;
  const candidateSimMap = new Map<string, number>();
  const candidateIds: string[] = [];

  if (embeddedCount > 0) {
    try {
      const queryText = buildQueryEmbeddingText(
        buildBuyerRequirementEmbeddingText({
          title: req.title,
          requestedMaterial: req.requested_material,
          materialCategory: req.material_category,
          intendedApplication: req.intended_application,
          description: req.description,
          acceptableAlternatives: req.acceptable_alternatives,
        })
      );
      const queryEmbed = await generateEmbedding(queryText);

      // Never pass unknown/null price as a price constraint; when target price is set, apply it strictly.
      const rpcRes = await supabase.rpc("match_waste_listings_semantic", {
        p_query_embedding: queryEmbed.pgVector,
        p_embedding_model: queryEmbed.modelId,
        p_required_quantity: req.required_quantity,
        p_required_unit: req.unit,
        p_max_price_per_unit: req.target_price_per_unit ?? undefined,
        p_currency: req.target_price_per_unit !== null ? req.currency : undefined,
        p_limit: 50,
      });

      if (!rpcRes.error && rpcRes.data && rpcRes.data.length > 0) {
        retrievalMode = "hybrid";
        for (const row of rpcRes.data) {
          if (row.business_id === businessId) continue;
          candidateIds.push(row.listing_id);
          candidateSimMap.set(row.listing_id, row.similarity);
        }
        if (embeddedCount < totalActiveCount) {
          notice = `${embeddedCount} of ${totalActiveCount} active cross-business listings currently have semantic embeddings indexed. Unindexed listings are not ranked semantically.`;
        }
      } else {
        notice =
          "Semantic matching returned no indexed candidates for this requirement's constraints; showing keyword & category retrieval instead.";
      }
    } catch {
      notice =
        "Semantic embedding service is temporarily unavailable. Showing deterministic keyword & category fallback results instead.";
    }
  } else {
    notice =
      "No active supplier listings currently have semantic embeddings indexed. Showing deterministic keyword & category fallback results.";
  }

  let rows: MarketplaceListing[] = [];
  if (retrievalMode === "hybrid" && candidateIds.length > 0) {
    const { data } = await supabase
      .from("waste_listings")
      .select(`${WASTE_LISTING_COLUMNS}, ${PUBLIC_BUSINESS_EMBED}`)
      .in("id", candidateIds)
      .eq("status", "active")
      .neq("business_id", businessId);
    rows = (data ?? []) as unknown as MarketplaceListing[];
  } else {
    const kw = extractKeywords([
      req.requested_material,
      req.title,
      req.intended_application,
      ...req.acceptable_alternatives,
    ]);
    let q = supabase
      .from("waste_listings")
      .select(`${WASTE_LISTING_COLUMNS}, ${PUBLIC_BUSINESS_EMBED}`)
      .eq("status", "active")
      .neq("business_id", businessId);

    const orParts: string[] = [];
    for (const k of kw) {
      orParts.push(
        `title.ilike.%${k}%`,
        `material_name.ilike.%${k}%`,
        `description.ilike.%${k}%`
      );
    }
    if (req.material_category) {
      const safeCat = sanitizeSearchQuery(req.material_category);
      if (safeCat) orParts.push(`material_category.eq.${safeCat}`);
    }
    if (orParts.length > 0) {
      q = q.or(orParts.join(","));
    }
    if (req.target_price_per_unit !== null) {
      q = q.eq("currency", req.currency);
    }

    const { data } = await q.order("created_at", { ascending: false }).limit(80);
    rows = (data ?? []) as unknown as MarketplaceListing[];
  }

  const eligibleMatches: SmartListingMatch[] = [];
  for (const item of rows) {
    if (item.business_id === businessId) continue;
    if (item.business && !item.business.is_published) continue;
    const unreserved =
      typeof item.unreserved_quantity === "number"
        ? item.unreserved_quantity
        : Math.max(0, item.available_quantity - item.reserved_quantity);

    const check = checkQuantityEligibility({
      requiredQuantity: req.required_quantity,
      requiredUnit: req.unit,
      minimumOrderQuantity: item.minimum_order_quantity,
      unreservedAvailableQuantity: unreserved,
      listingUnit: item.unit,
    });
    if (!check.eligible || check.grossRequiredInListingUnit === null) continue;

    // Strict price/currency rule: never invent currency conversions or treat unknown prices as satisfying explicit caps.
    if (req.target_price_per_unit !== null) {
      if (item.currency !== req.currency) continue;
      try {
        const unitsOfListingPerReqUnit = convertQuantity(1, req.unit, item.unit);
        const normalizedListingPrice = item.price_per_unit * unitsOfListingPerReqUnit;
        if (normalizedListingPrice > req.target_price_per_unit + 1e-9) continue;
      } catch {
        continue;
      }
    }

    const similarity =
      retrievalMode === "hybrid" ? (candidateSimMap.get(item.id) ?? null) : null;

    eligibleMatches.push({
      listingId: item.id,
      businessId: item.business_id,
      businessName: item.business?.name ?? "Published Producer",
      businessIndustry: item.business?.industry ?? "",
      title: item.title,
      materialName: item.material_name,
      materialCategory: item.material_category,
      location: formatLocation(item.city, item.state_region, item.country),
      unit: item.unit,
      availableQuantity: item.available_quantity,
      unreservedQuantity: unreserved,
      minimumOrderQuantity: item.minimum_order_quantity,
      pricePerUnit: item.price_per_unit,
      currency: item.currency,
      similarity,
      matchSource: retrievalMode,
      normalizedRequiredQuantity: check.grossRequiredInListingUnit,
      explanation: `Meets MOQ (${item.minimum_order_quantity} ${item.unit}) and unreserved stock (${unreserved} ${item.unit}) for ${req.required_quantity} ${req.unit} required.`,
    });
  }

  eligibleMatches.sort((a, b) => {
    if (a.similarity !== null && b.similarity !== null && a.similarity !== b.similarity) {
      return b.similarity - a.similarity;
    }
    return a.listingId.localeCompare(b.listingId);
  });

  const finalMatches = eligibleMatches.slice(0, 20);
  if (finalMatches.length > 0) {
    // Sparse persistence (upsert eligible matches only, never Cartesian products).
    await supabase.from("matches").upsert(
      finalMatches.map((m) => ({
        listing_id: m.listingId,
        requirement_id: req.id,
        match_source: m.matchSource,
        quantity_eligible: true,
        normalized_required_quantity: m.normalizedRequiredQuantity,
        normalized_unit: m.unit,
        semantic_similarity:
          m.similarity !== null ? Number(m.similarity.toFixed(5)) : null,
        embedding_model: m.matchSource === "hybrid" ? embeddingModel : null,
        notes: m.explanation,
      })),
      { onConflict: "listing_id,requirement_id" }
    );
  }

  return {
    items: finalMatches,
    retrievalMode,
    embeddingModel,
    embeddedCount,
    totalActiveCount,
    boundedCandidateLimit: retrievalMode === "hybrid" ? 50 : 80,
    notice,
  };
}

/**
 * Producer-to-Buyer Smart Matching.
 * Fetches up to 100 semantic candidates from `match_buyer_requirements_semantic`
 * (since that RPC does NOT perform quantity eligibility), then strictly enforces
 * unit compatibility, MOQ, unreserved stock, and own-business exclusion in code.
 */
export async function findMatchesForListing(
  supabase: SupabaseClient<Database>,
  businessId: string,
  listingId: string
): Promise<MatchRunResult<SmartRequirementMatch>> {
  const { data: listing, error: listingErr } = await supabase
    .from("waste_listings")
    .select(WASTE_LISTING_COLUMNS)
    .eq("id", listingId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (listingErr || !listing) {
    throw new Error("Waste listing not found or unauthorized.");
  }

  const unreserved =
    typeof listing.unreserved_quantity === "number"
      ? listing.unreserved_quantity
      : Math.max(0, listing.available_quantity - listing.reserved_quantity);

  const embeddingModel = getConfiguredEmbeddingModelId();
  const [totalActiveRes, embeddedActiveRes] = await Promise.all([
    supabase
      .from("buyer_requirements")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .neq("business_id", businessId),
    supabase
      .from("buyer_requirements")
      .select("id", { count: "exact", head: true })
      .eq("status", "active")
      .neq("business_id", businessId)
      .eq("embedding_model", embeddingModel)
      .not("embedding", "is", null),
  ]);

  const totalActiveCount = totalActiveRes.count ?? 0;
  const embeddedCount = embeddedActiveRes.count ?? 0;

  let retrievalMode: "hybrid" | "deterministic" = "deterministic";
  let notice: string | null = null;
  const candidateSimMap = new Map<string, number>();
  const candidateIds: string[] = [];

  if (embeddedCount > 0) {
    try {
      const queryText = buildQueryEmbeddingText(
        buildWasteListingEmbeddingText({
          title: listing.title,
          materialName: listing.material_name,
          materialCategory: listing.material_category,
          description: listing.description,
        })
      );
      const queryEmbed = await generateEmbedding(queryText);

      const rpcRes = await supabase.rpc("match_buyer_requirements_semantic", {
        p_query_embedding: queryEmbed.pgVector,
        p_embedding_model: queryEmbed.modelId,
        p_limit: 100,
      });

      if (!rpcRes.error && rpcRes.data && rpcRes.data.length > 0) {
        retrievalMode = "hybrid";
        for (const row of rpcRes.data) {
          if (row.business_id === businessId) continue;
          candidateIds.push(row.requirement_id);
          candidateSimMap.set(row.requirement_id, row.similarity);
        }
        const notes: string[] = [];
        if (embeddedCount < totalActiveCount) {
          notes.push(
            `${embeddedCount} of ${totalActiveCount} active cross-business requirements currently have semantic embeddings indexed.`
          );
        }
        if (rpcRes.data.length >= 100) {
          notes.push(
            "Semantic candidate retrieval is bounded to the top 100 requirements before quantity eligibility filtering."
          );
        }
        if (notes.length > 0) notice = notes.join(" ");
      } else {
        notice =
          "No indexed buyer requirements matched semantically; showing keyword & category fallback retrieval.";
      }
    } catch {
      notice =
        "Semantic embedding service is temporarily unavailable. Showing deterministic keyword & category fallback results instead.";
    }
  } else {
    notice =
      "No active buyer requirements currently have semantic embeddings indexed. Showing deterministic keyword & category fallback results.";
  }

  let rows: MarketplaceRequirement[] = [];
  if (retrievalMode === "hybrid" && candidateIds.length > 0) {
    const { data } = await supabase
      .from("buyer_requirements")
      .select(`${BUYER_REQUIREMENT_COLUMNS}, ${PUBLIC_BUYER_EMBED}`)
      .in("id", candidateIds)
      .eq("status", "active")
      .neq("business_id", businessId);
    rows = (data ?? []) as unknown as MarketplaceRequirement[];
  } else {
    const kw = extractKeywords([
      listing.material_name,
      listing.title,
      listing.material_category,
    ]);
    let q = supabase
      .from("buyer_requirements")
      .select(`${BUYER_REQUIREMENT_COLUMNS}, ${PUBLIC_BUYER_EMBED}`)
      .eq("status", "active")
      .neq("business_id", businessId);

    const orParts: string[] = [];
    for (const k of kw) {
      orParts.push(
        `title.ilike.%${k}%`,
        `requested_material.ilike.%${k}%`,
        `intended_application.ilike.%${k}%`,
        `description.ilike.%${k}%`
      );
    }
    if (listing.material_category) {
      const safeCat = sanitizeSearchQuery(listing.material_category);
      if (safeCat) orParts.push(`material_category.eq.${safeCat}`);
    }
    if (orParts.length > 0) {
      q = q.or(orParts.join(","));
    }

    const { data } = await q.order("created_at", { ascending: false }).limit(100);
    rows = (data ?? []) as unknown as MarketplaceRequirement[];
  }

  const eligibleMatches: SmartRequirementMatch[] = [];
  for (const item of rows) {
    if (item.business_id === businessId) continue;
    if (item.business && !item.business.is_published) continue;

    // Reverse matching RPC does NOT check quantity eligibility — enforce strictly here.
    const check = checkQuantityEligibility({
      requiredQuantity: item.required_quantity,
      requiredUnit: item.unit,
      minimumOrderQuantity: listing.minimum_order_quantity,
      unreservedAvailableQuantity: unreserved,
      listingUnit: listing.unit,
    });
    if (!check.eligible || check.grossRequiredInListingUnit === null) continue;

    const similarity =
      retrievalMode === "hybrid" ? (candidateSimMap.get(item.id) ?? null) : null;

    eligibleMatches.push({
      requirementId: item.id,
      businessId: item.business_id,
      businessName: item.business?.name ?? "Registered Buyer",
      businessIndustry: item.business?.industry ?? "",
      title: item.title,
      requestedMaterial: item.requested_material,
      materialCategory: item.material_category,
      intendedApplication: item.intended_application,
      location: formatLocation(item.city, item.state_region, item.country),
      requiredQuantity: item.required_quantity,
      unit: item.unit,
      targetPricePerUnit: item.target_price_per_unit,
      currency: item.currency,
      similarity,
      matchSource: retrievalMode,
      normalizedRequiredQuantityInListingUnit: check.grossRequiredInListingUnit,
      explanation: `Buyer requires ${item.required_quantity} ${item.unit} (${check.grossRequiredInListingUnit} ${listing.unit}), within MOQ (${listing.minimum_order_quantity} ${listing.unit}) and unreserved stock (${unreserved} ${listing.unit}).`,
    });
  }

  eligibleMatches.sort((a, b) => {
    if (a.similarity !== null && b.similarity !== null && a.similarity !== b.similarity) {
      return b.similarity - a.similarity;
    }
    return a.requirementId.localeCompare(b.requirementId);
  });

  const finalMatches = eligibleMatches.slice(0, 20);
  if (finalMatches.length > 0) {
    await supabase.from("matches").upsert(
      finalMatches.map((m) => ({
        listing_id: listing.id,
        requirement_id: m.requirementId,
        match_source: m.matchSource,
        quantity_eligible: true,
        normalized_required_quantity: m.normalizedRequiredQuantityInListingUnit,
        normalized_unit: listing.unit,
        semantic_similarity:
          m.similarity !== null ? Number(m.similarity.toFixed(5)) : null,
        embedding_model: m.matchSource === "hybrid" ? embeddingModel : null,
        notes: m.explanation,
      })),
      { onConflict: "listing_id,requirement_id" }
    );
  }

  return {
    items: finalMatches,
    retrievalMode,
    embeddingModel,
    embeddedCount,
    totalActiveCount,
    boundedCandidateLimit: 100,
    notice,
  };
}
