"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getActiveBusinessContext } from "@/lib/db/queries";
import { parseStrictDecimal } from "@/lib/validation/procurement";
import {
  createExchangeRequestSchema,
  mapExchangeRpcError,
  updateBuyerBenchmarkSchema,
  type CreateExchangeRequestInput,
  type UpdateBuyerBenchmarkInput,
} from "@/lib/validation/exchanges";

export type ExchangeActionResult =
  | { status: "success"; message: string; id?: string; redirectTo?: string }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> };

async function requireAuthBusiness(capability?: "producer" | "buyer") {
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
      message: "Complete business onboarding before managing exchanges.",
    };
  }

  if (capability === "producer" && !ctx.business.is_producer) {
    return {
      ok: false as const,
      message:
        "Enable Waste Producer capability in Business Settings for producer actions.",
    };
  }
  if (capability === "buyer" && !ctx.business.is_buyer) {
    return {
      ok: false as const,
      message:
        "Enable Resource Buyer capability in Business Settings for buyer actions.",
    };
  }

  return { ok: true as const, supabase, user, ctx };
}

function revalidateExchangeViews(listingId?: string, requestId?: string) {
  revalidatePath("/exchanges");
  if (requestId) revalidatePath(`/exchanges/${requestId}`);
  if (listingId) {
    revalidatePath(`/marketplace/listings/${listingId}`);
    revalidatePath(`/listings/${listingId}/edit`);
  }
  revalidatePath("/listings");
  revalidatePath("/marketplace");
  revalidatePath("/impact");
  revalidatePath("/dashboard");
}

export async function createExchangeRequestAction(
  input: CreateExchangeRequestInput
): Promise<ExchangeActionResult> {
  const parsed = createExchangeRequestSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = String(issue.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = issue.message;
    }
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Review the highlighted fields.",
      fieldErrors,
    };
  }

  const auth = await requireAuthBusiness("buyer");
  if (!auth.ok) return { status: "error", message: auth.message };

  const data = parsed.data;

  // Verify live listing price & currency match what the buyer confirmed.
  const { data: liveListing } = await auth.supabase
    .from("waste_listings")
    .select("id, business_id, price_per_unit, currency, status")
    .eq("id", data.listingId)
    .maybeSingle();

  if (!liveListing) {
    return {
      status: "error",
      message: "This waste listing could not be found or is no longer available.",
    };
  }

  if (liveListing.business_id === auth.ctx.business.id) {
    return {
      status: "error",
      message: "You cannot submit an exchange request against your own listing.",
    };
  }

  if (
    Math.abs(liveListing.price_per_unit - data.expectedPricePerUnit) > 1e-6 ||
    liveListing.currency !== data.expectedCurrency
  ) {
    return {
      status: "error",
      message:
        "The listing price or currency changed while you were reviewing this request. Refresh the page to review updated terms before submitting.",
    };
  }

  const requestedQty = parseStrictDecimal(data.requestedQuantity)!;
  const yieldPct = parseStrictDecimal(data.yieldPercent || "100")!;
  const transportCost = data.estimatedTransportCost?.trim()
    ? parseStrictDecimal(data.estimatedTransportCost)!
    : undefined;
  const processingCost = data.estimatedProcessingCost?.trim()
    ? parseStrictDecimal(data.estimatedProcessingCost)!
    : undefined;
  const baselinePrice =
    data.conventionalBaselinePricePerUsableListingUnit?.trim()
      ? parseStrictDecimal(data.conventionalBaselinePricePerUsableListingUnit)!
      : undefined;

  const { data: requestId, error } = await auth.supabase.rpc(
    "create_exchange_request",
    {
      p_listing_id: data.listingId,
      p_buyer_business_id: auth.ctx.business.id,
      p_requested_quantity: requestedQty,
      p_requested_unit: data.requestedUnit,
      p_requirement_id: data.requirementId || undefined,
      p_usable_yield_fraction: yieldPct / 100,
      p_is_usable_quantity: data.isUsableQuantity,
      p_estimated_transport_cost: transportCost,
      p_estimated_processing_cost: processingCost,
      p_conventional_baseline_price_per_unit: baselinePrice,
      p_message: data.message || undefined,
    }
  );

  if (error || !requestId) {
    return {
      status: "error",
      message: mapExchangeRpcError(error ?? {}),
    };
  }

  revalidateExchangeViews(data.listingId, requestId);

  return {
    status: "success",
    message: "Exchange request submitted. Inventory is not reserved until the producer accepts.",
    id: requestId,
    redirectTo: `/exchanges/${requestId}`,
  };
}

export async function acceptExchangeRequestAction(
  requestId: string
): Promise<ExchangeActionResult> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
    return { status: "error", message: "Invalid exchange request identifier." };
  }
  const auth = await requireAuthBusiness("producer");
  if (!auth.ok) return { status: "error", message: auth.message };

  const { data: reqMeta } = await auth.supabase
    .from("exchange_requests")
    .select("listing_id")
    .eq("id", requestId)
    .maybeSingle();

  const { data: reservationId, error } = await auth.supabase.rpc(
    "accept_exchange_request",
    { p_request_id: requestId }
  );

  if (error || !reservationId) {
    return { status: "error", message: mapExchangeRpcError(error ?? {}) };
  }

  revalidateExchangeViews(reqMeta?.listing_id, requestId);
  return {
    status: "success",
    message: "Request accepted and inventory reserved atomically.",
    id: reservationId,
  };
}

export async function rejectExchangeRequestAction(
  requestId: string,
  reason?: string
): Promise<ExchangeActionResult> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
    return { status: "error", message: "Invalid exchange request identifier." };
  }
  const auth = await requireAuthBusiness("producer");
  if (!auth.ok) return { status: "error", message: auth.message };

  const safeReason = (reason ?? "").trim().slice(0, 500) || undefined;
  const { error } = await auth.supabase.rpc("reject_exchange_request", {
    p_request_id: requestId,
    p_reason: safeReason,
  });

  if (error) {
    return { status: "error", message: mapExchangeRpcError(error) };
  }

  revalidateExchangeViews(undefined, requestId);
  return {
    status: "success",
    message: "Exchange request rejected. No inventory was affected.",
  };
}

export async function cancelExchangeRequestAction(
  requestId: string,
  reason?: string
): Promise<ExchangeActionResult> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
    return { status: "error", message: "Invalid exchange request identifier." };
  }
  const auth = await requireAuthBusiness();
  if (!auth.ok) return { status: "error", message: auth.message };

  const { data: reqMeta } = await auth.supabase
    .from("exchange_requests")
    .select("listing_id")
    .eq("id", requestId)
    .maybeSingle();

  const safeReason = (reason ?? "").trim().slice(0, 500) || undefined;
  const { error } = await auth.supabase.rpc("cancel_exchange_request", {
    p_request_id: requestId,
    p_reason: safeReason,
  });

  if (error) {
    return { status: "error", message: mapExchangeRpcError(error) };
  }

  revalidateExchangeViews(reqMeta?.listing_id, requestId);
  return {
    status: "success",
    message:
      "Exchange request cancelled. Any active inventory reservation has been released.",
  };
}

export async function completeExchangeAction(
  requestId: string
): Promise<ExchangeActionResult> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
    return { status: "error", message: "Invalid exchange request identifier." };
  }
  const auth = await requireAuthBusiness("producer");
  if (!auth.ok) return { status: "error", message: auth.message };

  const { data: reqMeta } = await auth.supabase
    .from("exchange_requests")
    .select("listing_id")
    .eq("id", requestId)
    .maybeSingle();

  const { data: exchangeId, error } = await auth.supabase.rpc(
    "complete_exchange",
    { p_request_id: requestId }
  );

  if (error || !exchangeId) {
    return { status: "error", message: mapExchangeRpcError(error ?? {}) };
  }

  revalidateExchangeViews(reqMeta?.listing_id, requestId);
  return {
    status: "success",
    message:
      "Exchange marked completed. Physical stock has been deducted and impact metrics updated.",
    id: exchangeId,
  };
}

export async function updateBuyerBenchmarkAction(
  input: UpdateBuyerBenchmarkInput
): Promise<ExchangeActionResult> {
  const parsed = updateBuyerBenchmarkSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Review benchmark fields.",
    };
  }
  const auth = await requireAuthBusiness("buyer");
  if (!auth.ok) return { status: "error", message: auth.message };

  const data = parsed.data;
  const baselinePrice = data.conventionalBaselinePricePerUnit?.trim()
    ? parseStrictDecimal(data.conventionalBaselinePricePerUnit)!
    : undefined;
  const actualTransport = data.actualTransportCost?.trim()
    ? parseStrictDecimal(data.actualTransportCost)!
    : undefined;
  const actualProcessing = data.actualProcessingCost?.trim()
    ? parseStrictDecimal(data.actualProcessingCost)!
    : undefined;

  const { error } = await auth.supabase.rpc("update_buyer_exchange_benchmark", {
    p_exchange_request_id: data.exchangeRequestId,
    p_conventional_baseline_price_per_unit: baselinePrice,
    p_actual_transport_cost: actualTransport,
    p_actual_processing_cost: actualProcessing,
  });

  if (error) {
    return { status: "error", message: mapExchangeRpcError(error) };
  }

  revalidateExchangeViews(undefined, data.exchangeRequestId);
  return {
    status: "success",
    message: "Private procurement benchmark updated.",
  };
}
