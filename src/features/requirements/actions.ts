"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveBusinessContext } from "@/lib/db/queries";
import { parseListInput } from "@/lib/validation/business";
import {
  buyerRequirementFormSchema,
  toNumericValue,
  type BuyerRequirementFormInput,
  type RequirementStatus,
} from "@/lib/validation/marketplace";
import {
  EMPTY_EMBEDDING_FIELDS,
  hasRequirementSemanticChange,
  syncRequirementEmbedding,
} from "@/server/services/embeddings";
import type { MarketplaceActionResult } from "@/features/listings/actions";

function extractFieldErrors(
  issues: { path: PropertyKey[]; message: string }[]
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

async function requireBuyerContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false as const,
      result: {
        status: "error" as const,
        message: "Your session has expired. Please sign in again.",
        redirectTo: "/login?next=/requirements",
      },
    };
  }

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) {
    return {
      ok: false as const,
      result: {
        status: "error" as const,
        message: "Complete business onboarding before managing requirements.",
        redirectTo: "/onboarding",
      },
    };
  }

  if (!ctx.business.is_buyer) {
    return {
      ok: false as const,
      result: {
        status: "error" as const,
        message:
          "Enable Resource Buyer capability in Business Settings to manage requirements.",
      },
    };
  }

  return { ok: true as const, supabase, user, ctx };
}

export async function createRequirementAction(
  input: BuyerRequirementFormInput
): Promise<MarketplaceActionResult> {
  const parsed = buyerRequirementFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please review the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const auth = await requireBuyerContext();
  if (!auth.ok) return auth.result;

  const data = parsed.data;
  const requiredQty = toNumericValue(data.requiredQuantity)!;
  const targetPrice = toNumericValue(data.targetPricePerUnit);
  const maxBudget = toNumericValue(data.maxTotalBudget);
  const maxDistance = toNumericValue(data.maxDistanceKm);

  // NOTE: `conventional_baseline_price_per_unit` is intentionally deferred
  // because Phase 2.1 excluded it from `authenticated` SELECT grants.
  const { data: created, error } = await auth.supabase
    .from("buyer_requirements")
    .insert({
      business_id: auth.ctx.business.id,
      title: data.title,
      requested_material: data.requestedMaterial,
      material_category: data.materialCategory || null,
      intended_application: data.intendedApplication,
      description: data.description,
      required_quantity: requiredQty,
      unit: data.unit,
      target_price_per_unit: targetPrice,
      max_total_budget: maxBudget,
      currency: data.currency,
      acceptable_alternatives: parseListInput(
        data.acceptableAlternativesText ?? ""
      ),
      city: data.city || null,
      state_region: data.stateRegion || null,
      country: data.country,
      max_distance_km: maxDistance,
      status: data.status,
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      status: "error",
      message:
        "Unable to create buyer requirement right now. Please try again.",
    };
  }

  // Best-effort semantic indexing when published; never blocks manual requirement creation.
  if (data.status === "active") {
    await syncRequirementEmbedding(
      auth.supabase,
      auth.ctx.business.id,
      created.id
    );
  }

  revalidatePath("/requirements");
  revalidatePath("/marketplace");
  revalidatePath("/dashboard");
  revalidatePath("/intelligence/matches");

  return {
    status: "success",
    message:
      data.status === "active"
        ? "Requirement published to the reverse marketplace."
        : "Requirement saved as draft.",
    id: created.id,
    redirectTo: "/requirements",
  };
}

export async function updateRequirementAction(
  requirementId: string,
  input: BuyerRequirementFormInput
): Promise<MarketplaceActionResult> {
  const parsed = buyerRequirementFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please review the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const auth = await requireBuyerContext();
  if (!auth.ok) return auth.result;

  const { data: existing } = await auth.supabase
    .from("buyer_requirements")
    .select(
      "id, title, requested_material, material_category, intended_application, description, acceptable_alternatives, embedding_model"
    )
    .eq("id", requirementId)
    .eq("business_id", auth.ctx.business.id)
    .maybeSingle();

  if (!existing) {
    return {
      status: "error",
      message: "Requirement not found or you do not have permission to edit it.",
    };
  }

  const data = parsed.data;
  const alternatives = parseListInput(data.acceptableAlternativesText ?? "");
  const semanticChanged = hasRequirementSemanticChange(existing, {
    title: data.title,
    requested_material: data.requestedMaterial,
    material_category: data.materialCategory || null,
    intended_application: data.intendedApplication,
    description: data.description,
    acceptable_alternatives: alternatives,
  });

  const { error } = await auth.supabase
    .from("buyer_requirements")
    .update({
      title: data.title,
      requested_material: data.requestedMaterial,
      material_category: data.materialCategory || null,
      intended_application: data.intendedApplication,
      description: data.description,
      required_quantity: toNumericValue(data.requiredQuantity)!,
      unit: data.unit,
      target_price_per_unit: toNumericValue(data.targetPricePerUnit),
      max_total_budget: toNumericValue(data.maxTotalBudget),
      currency: data.currency,
      acceptable_alternatives: alternatives,
      city: data.city || null,
      state_region: data.stateRegion || null,
      country: data.country,
      max_distance_km: toNumericValue(data.maxDistanceKm),
      status: data.status,
      ...(semanticChanged ? EMPTY_EMBEDDING_FIELDS : {}),
    })
    .eq("id", requirementId)
    .eq("business_id", auth.ctx.business.id)
    .select("id")
    .single();

  if (error) {
    return {
      status: "error",
      message:
        "Unable to save requirement changes right now. Please try again.",
    };
  }

  if (data.status === "active" && (semanticChanged || !existing.embedding_model)) {
    await syncRequirementEmbedding(
      auth.supabase,
      auth.ctx.business.id,
      requirementId
    );
  }

  revalidatePath("/requirements");
  revalidatePath(`/requirements/${requirementId}/edit`);
  revalidatePath(`/marketplace/requirements/${requirementId}`);
  revalidatePath("/marketplace");
  revalidatePath("/dashboard");
  revalidatePath("/intelligence/matches");

  return {
    status: "success",
    message: "Buyer requirement updated.",
    id: requirementId,
    redirectTo: "/requirements",
  };
}

export async function setRequirementStatusAction(
  requirementId: string,
  nextStatus: RequirementStatus
): Promise<MarketplaceActionResult> {
  if (!["draft", "active", "paused", "closed", "archived"].includes(nextStatus)) {
    return {
      status: "error",
      message: "Unsupported requirement status change.",
    };
  }

  const auth = await requireBuyerContext();
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from("buyer_requirements")
    .update({ status: nextStatus })
    .eq("id", requirementId)
    .eq("business_id", auth.ctx.business.id)
    .select("id")
    .single();

  if (error) {
    return {
      status: "error",
      message: "Unable to update requirement status right now.",
    };
  }

  revalidatePath("/requirements");
  revalidatePath(`/marketplace/requirements/${requirementId}`);
  revalidatePath("/marketplace");
  revalidatePath("/dashboard");

  const label =
    nextStatus === "active"
      ? "Requirement published."
      : nextStatus === "paused"
        ? "Requirement paused."
        : nextStatus === "archived"
          ? "Requirement archived."
          : nextStatus === "closed"
            ? "Requirement closed."
            : "Requirement moved to draft.";
  return { status: "success", message: label };
}

export async function deleteRequirementAction(
  requirementId: string
): Promise<MarketplaceActionResult> {
  const auth = await requireBuyerContext();
  if (!auth.ok) return auth.result;

  if (
    auth.ctx.membership.role !== "owner" &&
    auth.ctx.membership.role !== "admin"
  ) {
    return {
      status: "error",
      message: "Only business owners and admins can delete draft requirements.",
    };
  }

  const { data: existing } = await auth.supabase
    .from("buyer_requirements")
    .select("id, status")
    .eq("id", requirementId)
    .eq("business_id", auth.ctx.business.id)
    .maybeSingle();

  if (!existing) {
    return {
      status: "error",
      message: "Requirement not found or permission denied.",
    };
  }

  if (existing.status !== "draft" && existing.status !== "archived") {
    return {
      status: "error",
      message:
        "Only draft or archived requirements can be deleted. Unpublish or archive this requirement first.",
    };
  }

  const { error } = await auth.supabase
    .from("buyer_requirements")
    .delete()
    .eq("id", requirementId)
    .eq("business_id", auth.ctx.business.id);

  if (error) {
    return {
      status: "error",
      message: "Unable to delete requirement right now.",
    };
  }

  revalidatePath("/requirements");
  revalidatePath("/marketplace");
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Requirement deleted.",
    redirectTo: "/requirements",
  };
}
