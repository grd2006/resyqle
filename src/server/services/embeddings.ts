import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { getConfiguredEmbeddingModelId } from "@/lib/ai/config";
import { generateEmbedding } from "@/lib/ai/embed-client";
import {
  buildBuyerRequirementEmbeddingText,
  buildWasteListingEmbeddingText,
} from "@/lib/ai/embeddings";
import { getSafeAiErrorMessage } from "@/lib/ai/errors";

export const EMPTY_EMBEDDING_FIELDS = {
  embedding: null,
  embedding_model: null,
  embedding_updated_at: null,
} as const;

export function hasListingSemanticChange(
  prev: {
    title: string;
    material_name: string;
    material_category: string;
    description: string;
  },
  next: {
    title: string;
    material_name: string;
    material_category: string;
    description: string;
  }
): boolean {
  return (
    buildWasteListingEmbeddingText({
      title: prev.title,
      materialName: prev.material_name,
      materialCategory: prev.material_category,
      description: prev.description,
    }) !==
    buildWasteListingEmbeddingText({
      title: next.title,
      materialName: next.material_name,
      materialCategory: next.material_category,
      description: next.description,
    })
  );
}

export function hasRequirementSemanticChange(
  prev: {
    title: string;
    requested_material: string;
    material_category: string | null;
    intended_application: string;
    description: string;
    acceptable_alternatives: string[];
  },
  next: {
    title: string;
    requested_material: string;
    material_category: string | null;
    intended_application: string;
    description: string;
    acceptable_alternatives: string[];
  }
): boolean {
  return (
    buildBuyerRequirementEmbeddingText({
      title: prev.title,
      requestedMaterial: prev.requested_material,
      materialCategory: prev.material_category,
      intendedApplication: prev.intended_application,
      description: prev.description,
      acceptableAlternatives: prev.acceptable_alternatives,
    }) !==
    buildBuyerRequirementEmbeddingText({
      title: next.title,
      requestedMaterial: next.requested_material,
      materialCategory: next.material_category,
      intendedApplication: next.intended_application,
      description: next.description,
      acceptableAlternatives: next.acceptable_alternatives,
    })
  );
}

export interface EmbeddingSyncResult {
  ok: boolean;
  skipped?: boolean;
  conflict?: boolean;
  modelId?: string;
  reason?: string;
}

/**
 * Generates and persists the embedding for an active owned waste listing.
 * Guards against concurrent edits by matching the exact `updated_at` snapshot
 * read before calling the external embedding API.
 */
export async function syncListingEmbedding(
  supabase: SupabaseClient<Database>,
  businessId: string,
  listingId: string
): Promise<EmbeddingSyncResult> {
  const { data: row, error } = await supabase
    .from("waste_listings")
    .select(
      "id, business_id, title, material_name, material_category, description, status, updated_at"
    )
    .eq("id", listingId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (error || !row) {
    return { ok: false, reason: "Listing not found or unauthorized." };
  }

  if (row.status !== "active") {
    return { ok: true, skipped: true, reason: "Only active listings are indexed." };
  }

  const inputText = buildWasteListingEmbeddingText({
    title: row.title,
    materialName: row.material_name,
    materialCategory: row.material_category,
    description: row.description,
  });

  try {
    const generated = await generateEmbedding(inputText);
    const { data: updated, error: updateErr } = await supabase
      .from("waste_listings")
      .update({
        embedding: generated.pgVector,
        embedding_model: generated.modelId,
        embedding_updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("business_id", businessId)
      .eq("updated_at", row.updated_at)
      .select("id")
      .maybeSingle();

    if (updateErr) {
      return { ok: false, reason: "Failed to persist listing embedding." };
    }
    if (!updated) {
      return {
        ok: false,
        conflict: true,
        reason: "Listing changed while indexing; skipped stale embedding write.",
      };
    }

    return { ok: true, modelId: generated.modelId };
  } catch (err) {
    return { ok: false, reason: getSafeAiErrorMessage(err) };
  }
}

/**
 * Generates and persists the embedding for an active owned buyer requirement.
 * Uses `updated_at` optimistic guard to prevent overwriting newer edits.
 */
export async function syncRequirementEmbedding(
  supabase: SupabaseClient<Database>,
  businessId: string,
  requirementId: string
): Promise<EmbeddingSyncResult> {
  const { data: row, error } = await supabase
    .from("buyer_requirements")
    .select(
      "id, business_id, title, requested_material, material_category, intended_application, description, acceptable_alternatives, status, updated_at"
    )
    .eq("id", requirementId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (error || !row) {
    return { ok: false, reason: "Requirement not found or unauthorized." };
  }

  if (row.status !== "active") {
    return {
      ok: true,
      skipped: true,
      reason: "Only active requirements are indexed.",
    };
  }

  const inputText = buildBuyerRequirementEmbeddingText({
    title: row.title,
    requestedMaterial: row.requested_material,
    materialCategory: row.material_category,
    intendedApplication: row.intended_application,
    description: row.description,
    acceptableAlternatives: row.acceptable_alternatives,
  });

  try {
    const generated = await generateEmbedding(inputText);
    const { data: updated, error: updateErr } = await supabase
      .from("buyer_requirements")
      .update({
        embedding: generated.pgVector,
        embedding_model: generated.modelId,
        embedding_updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("business_id", businessId)
      .eq("updated_at", row.updated_at)
      .select("id")
      .maybeSingle();

    if (updateErr) {
      return { ok: false, reason: "Failed to persist requirement embedding." };
    }
    if (!updated) {
      return {
        ok: false,
        conflict: true,
        reason:
          "Requirement changed while indexing; skipped stale embedding write.",
      };
    }

    return { ok: true, modelId: generated.modelId };
  } catch (err) {
    return { ok: false, reason: getSafeAiErrorMessage(err) };
  }
}

export async function getBusinessEmbeddingCoverage(
  supabase: SupabaseClient<Database>,
  businessId: string
): Promise<{
  embeddingModel: string;
  listingsActive: number;
  listingsIndexed: number;
  requirementsActive: number;
  requirementsIndexed: number;
}> {
  const embeddingModel = getConfiguredEmbeddingModelId();
  const [la, li, ra, ri] = await Promise.all([
    supabase
      .from("waste_listings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId)
      .eq("status", "active"),
    supabase
      .from("waste_listings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId)
      .eq("status", "active")
      .eq("embedding_model", embeddingModel)
      .not("embedding", "is", null),
    supabase
      .from("buyer_requirements")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId)
      .eq("status", "active"),
    supabase
      .from("buyer_requirements")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId)
      .eq("status", "active")
      .eq("embedding_model", embeddingModel)
      .not("embedding", "is", null),
  ]);

  return {
    embeddingModel,
    listingsActive: la.count ?? 0,
    listingsIndexed: li.count ?? 0,
    requirementsActive: ra.count ?? 0,
    requirementsIndexed: ri.count ?? 0,
  };
}

/**
 * Bounded explicit user action to index active records missing current embeddings.
 * Avoids uncontrolled backfills or external queues.
 */
export async function refreshMissingEmbeddingsForBusiness(
  supabase: SupabaseClient<Database>,
  businessId: string,
  maxPerTable = 5
): Promise<{
  listingsAttempted: number;
  listingsIndexed: number;
  requirementsAttempted: number;
  requirementsIndexed: number;
  errors: string[];
}> {
  const limit = Math.max(1, Math.min(maxPerTable, 5));
  const modelId = getConfiguredEmbeddingModelId();
  const errors: string[] = [];

  const [listingsRes, reqsRes] = await Promise.all([
    supabase
      .from("waste_listings")
      .select("id, embedding_model")
      .eq("business_id", businessId)
      .eq("status", "active")
      .or(`embedding.is.null,embedding_model.neq.${modelId}`)
      .limit(limit),
    supabase
      .from("buyer_requirements")
      .select("id, embedding_model")
      .eq("business_id", businessId)
      .eq("status", "active")
      .or(`embedding.is.null,embedding_model.neq.${modelId}`)
      .limit(limit),
  ]);

  let listingsIndexed = 0;
  const listings = listingsRes.data ?? [];
  for (const row of listings) {
    const res = await syncListingEmbedding(supabase, businessId, row.id);
    if (res.ok && !res.skipped) listingsIndexed += 1;
    else if (!res.ok && res.reason && errors.length < 3) errors.push(res.reason);
  }

  let requirementsIndexed = 0;
  const reqs = reqsRes.data ?? [];
  for (const row of reqs) {
    const res = await syncRequirementEmbedding(supabase, businessId, row.id);
    if (res.ok && !res.skipped) requirementsIndexed += 1;
    else if (!res.ok && res.reason && errors.length < 3) errors.push(res.reason);
  }

  return {
    listingsAttempted: listings.length,
    listingsIndexed,
    requirementsAttempted: reqs.length,
    requirementsIndexed,
    errors,
  };
}
