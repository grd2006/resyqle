"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveBusinessContext } from "@/lib/db/queries";
import { assertUserAiRateLimit } from "@/lib/ai/config";
import { getSafeAiErrorMessage } from "@/lib/ai/errors";
import { generateStructuredJson } from "@/lib/ai/generate";
import {
  buildMaterialSubstitutionPrompt,
  buildResourceDiscoveryPrompt,
  buildWasteDiscoveryPrompt,
  MATERIAL_SUBSTITUTION_RESPONSE_SCHEMA,
  MATERIAL_SUBSTITUTION_SYSTEM_INSTRUCTION,
  RESOURCE_DISCOVERY_RESPONSE_SCHEMA,
  RESOURCE_DISCOVERY_SYSTEM_INSTRUCTION,
  WASTE_DISCOVERY_RESPONSE_SCHEMA,
  WASTE_DISCOVERY_SYSTEM_INSTRUCTION,
} from "@/lib/ai/prompts";
import {
  materialSubstitutionInputSchema,
  materialSubstitutionOutputSchema,
  resourceDiscoveryInputSchema,
  resourceDiscoveryOutputSchema,
  wasteDiscoveryInputSchema,
  wasteDiscoveryOutputSchema,
  type MaterialSubstitutionInput,
  type ResourceDiscoveryInput,
  type WasteDiscoveryInput,
  type WasteSuggestion,
  type ResourceCandidate,
  type SubstitutionAlternative,
} from "@/lib/ai/schemas";
import {
  findLiveListingsForTerms,
  findLiveRequirementsForTerms,
  findMatchesForListing,
  findMatchesForRequirement,
  type MatchRunResult,
  type SmartListingMatch,
  type SmartRequirementMatch,
} from "@/server/services/matching";
import {
  getBusinessEmbeddingCoverage,
  refreshMissingEmbeddingsForBusiness,
} from "@/server/services/embeddings";
import type { MarketplaceListing, MarketplaceRequirement } from "@/lib/db/marketplace";
import type { Json } from "@/types/database.types";
import type { MeasurementUnit } from "@/lib/domain/units";

export type LiveListingOpportunity = MarketplaceListing & {
  eligibilityLabel: string;
  eligible: boolean | null;
};

export type LiveRequirementOpportunity = MarketplaceRequirement & {
  eligibilityLabel: string;
  eligible: boolean | null;
};

export interface PersistedWasteRecommendation {
  id: string;
  status: "pending" | "confirmed" | "dismissed" | "converted";
  modelId: string | null;
  createdAt: string;
  suggestion: WasteSuggestion;
  convertedListingId: string | null;
}

export interface PersistedResourceRecommendation {
  id: string;
  status: "pending" | "confirmed" | "dismissed" | "converted";
  modelId: string | null;
  createdAt: string;
  candidate: ResourceCandidate;
  convertedRequirementId: string | null;
}

export interface PersistedSubstitutionRecommendation {
  id: string;
  status: "pending" | "confirmed" | "dismissed" | "converted";
  modelId: string | null;
  createdAt: string;
  alternative: SubstitutionAlternative;
  safetyCriticalNotice: string;
  convertedRequirementId: string | null;
}

async function requireIntelligenceContext(capability?: "producer" | "buyer") {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false as const,
      message: "Your session has expired. Please sign in again.",
    };
  }

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) {
    return {
      ok: false as const,
      message: "Complete business onboarding before using AI tools.",
    };
  }

  if (capability === "producer" && !ctx.business.is_producer) {
    return {
      ok: false as const,
      message:
        "Enable Waste Producer capability in Business Settings to run Waste Discovery.",
    };
  }
  if (capability === "buyer" && !ctx.business.is_buyer) {
    return {
      ok: false as const,
      message:
        "Enable Resource Buyer capability in Business Settings to use buyer AI tools.",
    };
  }

  return { ok: true as const, supabase, user, ctx };
}

function firstError(issues: { message: string }[]): string {
  return issues[0]?.message ?? "Please review your input and try again.";
}

export async function runWasteDiscoveryAction(
  input: WasteDiscoveryInput
): Promise<
  | {
      status: "success";
      modelUsed: string;
      usedFallback: boolean;
      disclaimer: string;
      recommendations: PersistedWasteRecommendation[];
      liveRequirements: LiveRequirementOpportunity[];
    }
  | { status: "error"; message: string }
> {
  const parsed = wasteDiscoveryInputSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: firstError(parsed.error.issues) };
  }

  const auth = await requireIntelligenceContext("producer");
  if (!auth.ok) return { status: "error", message: auth.message };

  try {
    assertUserAiRateLimit(auth.user.id);

    const generated = await generateStructuredJson({
      operation: "waste_discovery",
      systemInstruction: WASTE_DISCOVERY_SYSTEM_INSTRUCTION,
      prompt: buildWasteDiscoveryPrompt(parsed.data),
      responseSchema: WASTE_DISCOVERY_RESPONSE_SCHEMA,
      zodSchema: wasteDiscoveryOutputSchema,
      temperature: 0.25,
      maxOutputTokens: 3584,
      thinkingLevel: "LOW",
    });

    const rowsToInsert = generated.data.suggestions.map((suggestion) => ({
      business_id: auth.ctx.business.id,
      recommendation_type: "waste_discovery" as const,
      payload: suggestion as unknown as NonNullable<Json>,
      is_hypothetical: true,
      status: "pending" as const,
      model_id: generated.modelUsed,
      created_by: auth.user.id,
    }));

    const { data: inserted, error: insertErr } = await auth.supabase
      .from("discovery_recommendations")
      .insert(rowsToInsert)
      .select("id, status, model_id, created_at, payload, converted_listing_id");

    if (insertErr || !inserted) {
      return {
        status: "error",
        message: "Unable to save AI recommendations right now.",
      };
    }

    const recommendations: PersistedWasteRecommendation[] = inserted.map(
      (row) => ({
        id: row.id,
        status: row.status,
        modelId: row.model_id,
        createdAt: row.created_at,
        suggestion: row.payload as unknown as WasteSuggestion,
        convertedListingId: row.converted_listing_id,
      })
    );

    const liveRequirements = await findLiveRequirementsForTerms(
      auth.supabase,
      auth.ctx.business.id,
      generated.data.suggestions.map((s) => ({
        materialName: s.materialName,
        category: s.suggestedCategory,
      })),
      { limit: 6 }
    );

    revalidatePath("/intelligence/discovery");
    revalidatePath("/dashboard");

    return {
      status: "success",
      modelUsed: generated.modelUsed,
      usedFallback: generated.usedFallback,
      disclaimer: generated.data.disclaimer,
      recommendations,
      liveRequirements,
    };
  } catch (err) {
    return { status: "error", message: getSafeAiErrorMessage(err) };
  }
}

export async function runResourceDiscoveryAction(
  input: ResourceDiscoveryInput
): Promise<
  | {
      status: "success";
      modelUsed: string;
      usedFallback: boolean;
      disclaimer: string;
      recommendations: PersistedResourceRecommendation[];
      liveListings: LiveListingOpportunity[];
    }
  | { status: "error"; message: string }
> {
  const parsed = resourceDiscoveryInputSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: firstError(parsed.error.issues) };
  }

  const auth = await requireIntelligenceContext("buyer");
  if (!auth.ok) return { status: "error", message: auth.message };

  let sourceRequirementId: string | null = null;
  if (parsed.data.sourceRequirementId) {
    const { data: ownedReq } = await auth.supabase
      .from("buyer_requirements")
      .select("id")
      .eq("id", parsed.data.sourceRequirementId)
      .eq("business_id", auth.ctx.business.id)
      .maybeSingle();
    if (!ownedReq) {
      return {
        status: "error",
        message: "Selected buyer requirement was not found or is unauthorized.",
      };
    }
    sourceRequirementId = ownedReq.id;
  }

  try {
    assertUserAiRateLimit(auth.user.id);

    const generated = await generateStructuredJson({
      operation: "resource_discovery",
      systemInstruction: RESOURCE_DISCOVERY_SYSTEM_INSTRUCTION,
      prompt: buildResourceDiscoveryPrompt(parsed.data),
      responseSchema: RESOURCE_DISCOVERY_RESPONSE_SCHEMA,
      zodSchema: resourceDiscoveryOutputSchema,
      temperature: 0.25,
      maxOutputTokens: 3584,
      thinkingLevel: "LOW",
    });

    const rowsToInsert = generated.data.candidates.map((candidate) => ({
      business_id: auth.ctx.business.id,
      recommendation_type: "resource_discovery" as const,
      source_requirement_id: sourceRequirementId,
      payload: candidate as unknown as NonNullable<Json>,
      is_hypothetical: true,
      status: "pending" as const,
      model_id: generated.modelUsed,
      created_by: auth.user.id,
    }));

    const { data: inserted, error: insertErr } = await auth.supabase
      .from("discovery_recommendations")
      .insert(rowsToInsert)
      .select(
        "id, status, model_id, created_at, payload, converted_requirement_id"
      );

    if (insertErr || !inserted) {
      return {
        status: "error",
        message: "Unable to save AI recommendations right now.",
      };
    }

    const recommendations: PersistedResourceRecommendation[] = inserted.map(
      (row) => ({
        id: row.id,
        status: row.status,
        modelId: row.model_id,
        createdAt: row.created_at,
        candidate: row.payload as unknown as ResourceCandidate,
        convertedRequirementId: row.converted_requirement_id,
      })
    );

    const reqQty = parsed.data.requiredQuantity
      ? Number(parsed.data.requiredQuantity)
      : null;
    const maxPrice = parsed.data.targetPricePerUnit
      ? Number(parsed.data.targetPricePerUnit)
      : null;

    const liveListings = await findLiveListingsForTerms(
      auth.supabase,
      auth.ctx.business.id,
      generated.data.candidates.map((c) => ({
        materialName: c.materialName,
        category: c.suggestedCategory,
      })),
      {
        requiredQuantity: reqQty,
        unit: (parsed.data.unit || "") as MeasurementUnit | "",
        currency: parsed.data.currency || undefined,
        maxPricePerUnit: maxPrice,
        limit: 8,
      }
    );

    revalidatePath("/intelligence/discovery");
    revalidatePath("/dashboard");

    return {
      status: "success",
      modelUsed: generated.modelUsed,
      usedFallback: generated.usedFallback,
      disclaimer: generated.data.disclaimer,
      recommendations,
      liveListings,
    };
  } catch (err) {
    return { status: "error", message: getSafeAiErrorMessage(err) };
  }
}

export async function runMaterialSubstitutionAction(
  input: MaterialSubstitutionInput
): Promise<
  | {
      status: "success";
      modelUsed: string;
      usedFallback: boolean;
      safetyCriticalNotice: string;
      disclaimer: string;
      recommendations: PersistedSubstitutionRecommendation[];
      liveListings: LiveListingOpportunity[];
    }
  | { status: "error"; message: string }
> {
  const parsed = materialSubstitutionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { status: "error", message: firstError(parsed.error.issues) };
  }

  const auth = await requireIntelligenceContext("buyer");
  if (!auth.ok) return { status: "error", message: auth.message };

  let sourceRequirementId: string | null = null;
  if (parsed.data.sourceRequirementId) {
    const { data: ownedReq } = await auth.supabase
      .from("buyer_requirements")
      .select("id")
      .eq("id", parsed.data.sourceRequirementId)
      .eq("business_id", auth.ctx.business.id)
      .maybeSingle();
    if (!ownedReq) {
      return {
        status: "error",
        message: "Selected buyer requirement was not found or is unauthorized.",
      };
    }
    sourceRequirementId = ownedReq.id;
  }

  let sourceListingId: string | null = null;
  if (parsed.data.sourceListingId) {
    const { data: visibleListing } = await auth.supabase
      .from("waste_listings")
      .select("id")
      .eq("id", parsed.data.sourceListingId)
      .maybeSingle();
    if (!visibleListing) {
      return {
        status: "error",
        message: "Selected reference listing was not found or is unauthorized.",
      };
    }
    sourceListingId = visibleListing.id;
  }

  try {
    assertUserAiRateLimit(auth.user.id);

    const generated = await generateStructuredJson({
      operation: "material_substitution",
      systemInstruction: MATERIAL_SUBSTITUTION_SYSTEM_INSTRUCTION,
      prompt: buildMaterialSubstitutionPrompt(parsed.data),
      responseSchema: MATERIAL_SUBSTITUTION_RESPONSE_SCHEMA,
      zodSchema: materialSubstitutionOutputSchema,
      temperature: 0.2,
      maxOutputTokens: 3584,
      thinkingLevel: "LOW",
    });

    const rowsToInsert = generated.data.alternatives.map((alternative) => ({
      business_id: auth.ctx.business.id,
      recommendation_type: "material_substitution" as const,
      source_requirement_id: sourceRequirementId,
      source_listing_id: sourceListingId,
      payload: {
        ...alternative,
        safetyCriticalNotice: generated.data.safetyCriticalNotice,
      } as unknown as NonNullable<Json>,
      is_hypothetical: true,
      status: "pending" as const,
      model_id: generated.modelUsed,
      created_by: auth.user.id,
    }));

    const { data: inserted, error: insertErr } = await auth.supabase
      .from("discovery_recommendations")
      .insert(rowsToInsert)
      .select(
        "id, status, model_id, created_at, payload, converted_requirement_id"
      );

    if (insertErr || !inserted) {
      return {
        status: "error",
        message: "Unable to save material alternatives right now.",
      };
    }

    const recommendations: PersistedSubstitutionRecommendation[] = inserted.map(
      (row) => {
        const payload = row.payload as unknown as SubstitutionAlternative & {
          safetyCriticalNotice?: string;
        };
        return {
          id: row.id,
          status: row.status,
          modelId: row.model_id,
          createdAt: row.created_at,
          alternative: payload,
          safetyCriticalNotice:
            payload.safetyCriticalNotice ?? generated.data.safetyCriticalNotice,
          convertedRequirementId: row.converted_requirement_id,
        };
      }
    );

    const reqQty = parsed.data.requiredQuantity
      ? Number(parsed.data.requiredQuantity)
      : null;
    const maxPrice = parsed.data.targetPricePerUnit
      ? Number(parsed.data.targetPricePerUnit)
      : null;

    const liveListings = await findLiveListingsForTerms(
      auth.supabase,
      auth.ctx.business.id,
      generated.data.alternatives.map((a) => ({
        materialName: a.alternativeMaterial,
        category: a.suggestedCategory,
      })),
      {
        requiredQuantity: reqQty,
        unit: (parsed.data.unit || "") as MeasurementUnit | "",
        currency: parsed.data.currency || undefined,
        maxPricePerUnit: maxPrice,
        limit: 8,
      }
    );

    revalidatePath("/intelligence/alternatives");
    revalidatePath("/dashboard");

    return {
      status: "success",
      modelUsed: generated.modelUsed,
      usedFallback: generated.usedFallback,
      safetyCriticalNotice: generated.data.safetyCriticalNotice,
      disclaimer: generated.data.disclaimer,
      recommendations,
      liveListings,
    };
  } catch (err) {
    return { status: "error", message: getSafeAiErrorMessage(err) };
  }
}

export async function updateRecommendationStatusAction(
  recommendationId: string,
  nextStatus: "confirmed" | "dismissed" | "pending"
): Promise<
  | { status: "success"; nextStatus: "confirmed" | "dismissed" | "pending" }
  | { status: "error"; message: string }
> {
  if (!["confirmed", "dismissed", "pending"].includes(nextStatus)) {
    return { status: "error", message: "Invalid recommendation status." };
  }

  const auth = await requireIntelligenceContext();
  if (!auth.ok) return { status: "error", message: auth.message };

  const updatePayload =
    nextStatus === "confirmed"
      ? {
          status: "confirmed" as const,
          confirmed_by: auth.user.id,
          confirmed_at: new Date().toISOString(),
        }
      : {
          status: nextStatus,
        };

  const { data, error } = await auth.supabase
    .from("discovery_recommendations")
    .update(updatePayload)
    .eq("id", recommendationId)
    .eq("business_id", auth.ctx.business.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return {
      status: "error",
      message: "Recommendation not found or permission denied.",
    };
  }

  revalidatePath("/intelligence/discovery");
  revalidatePath("/intelligence/alternatives");
  revalidatePath("/dashboard");

  return { status: "success", nextStatus };
}

export async function findLiveBuyersForWasteAction(
  materialName: string,
  category?: string
): Promise<
  | { status: "success"; items: LiveRequirementOpportunity[] }
  | { status: "error"; message: string }
> {
  const auth = await requireIntelligenceContext("producer");
  if (!auth.ok) return { status: "error", message: auth.message };

  const items = await findLiveRequirementsForTerms(
    auth.supabase,
    auth.ctx.business.id,
    [{ materialName, category }],
    { limit: 6 }
  );
  return { status: "success", items };
}

export async function runSmartMatchesForRequirementAction(
  requirementId: string
): Promise<
  | ({ status: "success" } & MatchRunResult<SmartListingMatch>)
  | { status: "error"; message: string }
> {
  const auth = await requireIntelligenceContext("buyer");
  if (!auth.ok) return { status: "error", message: auth.message };

  try {
    assertUserAiRateLimit(auth.user.id);
    const result = await findMatchesForRequirement(
      auth.supabase,
      auth.ctx.business.id,
      requirementId
    );
    revalidatePath("/intelligence/matches");
    return { status: "success", ...result };
  } catch (err) {
    return { status: "error", message: getSafeAiErrorMessage(err) };
  }
}

export async function runSmartMatchesForListingAction(
  listingId: string
): Promise<
  | ({ status: "success" } & MatchRunResult<SmartRequirementMatch>)
  | { status: "error"; message: string }
> {
  const auth = await requireIntelligenceContext("producer");
  if (!auth.ok) return { status: "error", message: auth.message };

  try {
    assertUserAiRateLimit(auth.user.id);
    const result = await findMatchesForListing(
      auth.supabase,
      auth.ctx.business.id,
      listingId
    );
    revalidatePath("/intelligence/matches");
    return { status: "success", ...result };
  } catch (err) {
    return { status: "error", message: getSafeAiErrorMessage(err) };
  }
}

export async function refreshBusinessEmbeddingsAction(): Promise<
  | {
      status: "success";
      listingsIndexed: number;
      listingsAttempted: number;
      requirementsIndexed: number;
      requirementsAttempted: number;
      coverage: Awaited<ReturnType<typeof getBusinessEmbeddingCoverage>>;
      warnings: string[];
    }
  | { status: "error"; message: string }
> {
  const auth = await requireIntelligenceContext();
  if (!auth.ok) return { status: "error", message: auth.message };

  try {
    assertUserAiRateLimit(auth.user.id);
    const batch = await refreshMissingEmbeddingsForBusiness(
      auth.supabase,
      auth.ctx.business.id,
      5
    );
    const coverage = await getBusinessEmbeddingCoverage(
      auth.supabase,
      auth.ctx.business.id
    );
    revalidatePath("/intelligence/matches");
    return {
      status: "success",
      listingsIndexed: batch.listingsIndexed,
      listingsAttempted: batch.listingsAttempted,
      requirementsIndexed: batch.requirementsIndexed,
      requirementsAttempted: batch.requirementsAttempted,
      coverage,
      warnings: batch.errors,
    };
  } catch (err) {
    return { status: "error", message: getSafeAiErrorMessage(err) };
  }
}
