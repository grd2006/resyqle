"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveBusinessContext } from "@/lib/db/queries";
import {
  toNumericValue,
  wasteListingFormSchema,
  type ListingStatus,
  type WasteListingFormInput,
} from "@/lib/validation/marketplace";
import {
  EMPTY_EMBEDDING_FIELDS,
  hasListingSemanticChange,
  syncListingEmbedding,
} from "@/server/services/embeddings";

export type MarketplaceActionResult =
  | {
      status: "success";
      message: string;
      id?: string;
      redirectTo?: string;
    }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string>;
      redirectTo?: string;
    };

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

async function requireProducerContext() {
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
        redirectTo: "/login?next=/listings",
      },
    };
  }

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) {
    return {
      ok: false as const,
      result: {
        status: "error" as const,
        message: "Complete business onboarding before managing listings.",
        redirectTo: "/onboarding",
      },
    };
  }

  if (!ctx.business.is_producer) {
    return {
      ok: false as const,
      result: {
        status: "error" as const,
        message:
          "Enable Waste Producer capability in Business Settings to manage listings.",
      },
    };
  }

  return { ok: true as const, supabase, user, ctx };
}

export async function createListingAction(
  input: WasteListingFormInput
): Promise<MarketplaceActionResult> {
  const parsed = wasteListingFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please review the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const auth = await requireProducerContext();
  if (!auth.ok) return auth.result;

  const data = parsed.data;
  const availableQty = toNumericValue(data.availableQuantity)!;
  const moq = toNumericValue(data.minimumOrderQuantity)!;
  const price = toNumericValue(data.pricePerUnit)!;
  const estQty = toNumericValue(data.estimatedGenerationQuantity);

  // Never insert `reserved_quantity` (defaults to 0) or generated `unreserved_quantity`.
  const { data: created, error } = await auth.supabase
    .from("waste_listings")
    .insert({
      business_id: auth.ctx.business.id,
      title: data.title,
      material_name: data.materialName,
      material_category: data.materialCategory,
      description: data.description,
      unit: data.unit,
      available_quantity: availableQty,
      minimum_order_quantity: moq,
      estimated_generation_quantity: estQty,
      generation_frequency:
        estQty !== null && data.generationFrequency
          ? data.generationFrequency
          : data.generationFrequency || null,
      price_per_unit: price,
      currency: data.currency,
      city: data.city || null,
      state_region: data.stateRegion || null,
      country: data.country,
      status: data.status,
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      status: "error",
      message: "Unable to create waste listing right now. Please try again.",
    };
  }

  // Best-effort semantic indexing when published; never blocks manual listing creation.
  if (data.status === "active") {
    await syncListingEmbedding(auth.supabase, auth.ctx.business.id, created.id);
  }

  revalidatePath("/listings");
  revalidatePath("/marketplace");
  revalidatePath("/dashboard");
  revalidatePath("/intelligence/matches");

  return {
    status: "success",
    message:
      data.status === "active"
        ? "Waste listing published to the supply marketplace."
        : "Waste listing saved as draft.",
    id: created.id,
    redirectTo: "/listings",
  };
}

export async function updateListingAction(
  listingId: string,
  input: WasteListingFormInput
): Promise<MarketplaceActionResult> {
  const parsed = wasteListingFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please review the highlighted fields.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const auth = await requireProducerContext();
  if (!auth.ok) return auth.result;

  const { data: existing, error: fetchError } = await auth.supabase
    .from("waste_listings")
    .select(
      "id, business_id, title, material_name, material_category, description, unit, reserved_quantity, status, embedding_model"
    )
    .eq("id", listingId)
    .eq("business_id", auth.ctx.business.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return {
      status: "error",
      message: "Listing not found or you do not have permission to edit it.",
    };
  }

  const data = parsed.data;
  const availableQty = toNumericValue(data.availableQuantity)!;
  const moq = toNumericValue(data.minimumOrderQuantity)!;
  const price = toNumericValue(data.pricePerUnit)!;
  const estQty = toNumericValue(data.estimatedGenerationQuantity);

  if (existing.reserved_quantity > 0 && data.unit !== existing.unit) {
    return {
      status: "error",
      message:
        "Measurement unit cannot be changed while active inventory reservations exist.",
      fieldErrors: {
        unit: `Keep unit as ${existing.unit} until active reservations clear.`,
      },
    };
  }

  if (availableQty < existing.reserved_quantity) {
    return {
      status: "error",
      message: `Available stock cannot be reduced below currently reserved quantity (${existing.reserved_quantity} ${existing.unit}).`,
      fieldErrors: {
        availableQuantity: `Must be at least ${existing.reserved_quantity}.`,
      },
    };
  }

  const semanticChanged = hasListingSemanticChange(existing, {
    title: data.title,
    material_name: data.materialName,
    material_category: data.materialCategory,
    description: data.description,
  });

  // Never mutate `reserved_quantity` or generated `unreserved_quantity`.
  // Invalidate stale embedding atomically when semantic content changes.
  const { error } = await auth.supabase
    .from("waste_listings")
    .update({
      title: data.title,
      material_name: data.materialName,
      material_category: data.materialCategory,
      description: data.description,
      unit: data.unit,
      available_quantity: availableQty,
      minimum_order_quantity: moq,
      estimated_generation_quantity: estQty,
      generation_frequency:
        estQty !== null && data.generationFrequency
          ? data.generationFrequency
          : data.generationFrequency || null,
      price_per_unit: price,
      currency: data.currency,
      city: data.city || null,
      state_region: data.stateRegion || null,
      country: data.country,
      status: data.status,
      ...(semanticChanged ? EMPTY_EMBEDDING_FIELDS : {}),
    })
    .eq("id", listingId)
    .eq("business_id", auth.ctx.business.id)
    .select("id")
    .single();

  if (error) {
    if (error.code === "23514") {
      return {
        status: "error",
        message:
          "Available stock cannot be reduced below currently reserved quantity.",
      };
    }
    if (error.code === "22023") {
      return {
        status: "error",
        message:
          "Unit cannot be changed while active inventory reservations exist.",
      };
    }
    return {
      status: "error",
      message: "Unable to save listing changes right now. Please try again.",
    };
  }

  // Regenerate only when active AND semantic text changed or embedding is missing.
  // Stock-only / price-only edits skip embedding regeneration entirely.
  if (data.status === "active" && (semanticChanged || !existing.embedding_model)) {
    await syncListingEmbedding(auth.supabase, auth.ctx.business.id, listingId);
  }

  revalidatePath("/listings");
  revalidatePath(`/listings/${listingId}/edit`);
  revalidatePath(`/marketplace/listings/${listingId}`);
  revalidatePath("/marketplace");
  revalidatePath("/dashboard");
  revalidatePath("/intelligence/matches");

  return {
    status: "success",
    message: "Waste listing updated.",
    id: listingId,
    redirectTo: "/listings",
  };
}

export async function setListingStatusAction(
  listingId: string,
  nextStatus: ListingStatus
): Promise<MarketplaceActionResult> {
  if (!["draft", "active", "paused", "archived"].includes(nextStatus)) {
    return { status: "error", message: "Unsupported listing status change." };
  }

  const auth = await requireProducerContext();
  if (!auth.ok) return auth.result;

  const { data: existing } = await auth.supabase
    .from("waste_listings")
    .select(
      "id, available_quantity, reserved_quantity, minimum_order_quantity, unit"
    )
    .eq("id", listingId)
    .eq("business_id", auth.ctx.business.id)
    .maybeSingle();

  if (!existing) {
    return {
      status: "error",
      message: "Listing not found or permission denied.",
    };
  }

  if (nextStatus === "active") {
    const unreserved = existing.available_quantity - existing.reserved_quantity;
    if (unreserved < existing.minimum_order_quantity) {
      return {
        status: "error",
        message: `Unreserved stock (${unreserved} ${existing.unit}) must be at least the MOQ (${existing.minimum_order_quantity} ${existing.unit}) to publish.`,
      };
    }
  }

  const { error } = await auth.supabase
    .from("waste_listings")
    .update({ status: nextStatus })
    .eq("id", listingId)
    .eq("business_id", auth.ctx.business.id)
    .select("id")
    .single();

  if (error) {
    return {
      status: "error",
      message: "Unable to update listing status right now.",
    };
  }

  revalidatePath("/listings");
  revalidatePath(`/marketplace/listings/${listingId}`);
  revalidatePath("/marketplace");
  revalidatePath("/dashboard");

  const label =
    nextStatus === "active"
      ? "Listing published."
      : nextStatus === "paused"
        ? "Listing paused."
        : nextStatus === "archived"
          ? "Listing archived."
          : "Listing moved to draft.";
  return { status: "success", message: label };
}

export async function deleteListingAction(
  listingId: string
): Promise<MarketplaceActionResult> {
  const auth = await requireProducerContext();
  if (!auth.ok) return auth.result;

  if (
    auth.ctx.membership.role !== "owner" &&
    auth.ctx.membership.role !== "admin"
  ) {
    return {
      status: "error",
      message: "Only business owners and admins can delete draft listings.",
    };
  }

  const { data: existing } = await auth.supabase
    .from("waste_listings")
    .select("id, status, reserved_quantity")
    .eq("id", listingId)
    .eq("business_id", auth.ctx.business.id)
    .maybeSingle();

  if (!existing) {
    return {
      status: "error",
      message: "Listing not found or permission denied.",
    };
  }

  if (existing.reserved_quantity > 0) {
    return {
      status: "error",
      message:
        "Listings with active inventory reservations cannot be deleted. Archive instead after reservations clear.",
    };
  }

  if (existing.status !== "draft" && existing.status !== "archived") {
    return {
      status: "error",
      message:
        "Only draft or archived listings can be deleted. Unpublish or archive this listing first.",
    };
  }

  const { error } = await auth.supabase
    .from("waste_listings")
    .delete()
    .eq("id", listingId)
    .eq("business_id", auth.ctx.business.id);

  if (error) {
    if (error.code === "23503") {
      return {
        status: "error",
        message:
          "This listing is referenced by exchange history and cannot be deleted. Keep it archived to preserve transaction records.",
      };
    }
    return {
      status: "error",
      message: "Unable to delete listing right now.",
    };
  }

  revalidatePath("/listings");
  revalidatePath("/marketplace");
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Listing deleted.",
    redirectTo: "/listings",
  };
}
