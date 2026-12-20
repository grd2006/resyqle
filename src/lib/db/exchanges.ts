import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";
import type { ImpactSummaryRow } from "@/lib/validation/exchanges";

export const EXCHANGE_REQUEST_COLUMNS =
  "id, listing_id, requirement_id, producer_business_id, buyer_business_id, requested_quantity, requested_unit, listing_material_name_snapshot, listing_unit_snapshot, agreed_quantity_in_listing_unit, agreed_price_per_unit, currency, usable_yield_fraction, message, rejection_reason, cancellation_reason, status, responded_at, cancelled_at, completed_at, created_at, updated_at" as const;

export const RESERVATION_COLUMNS =
  "id, exchange_request_id, listing_id, reserved_quantity, unit, status, released_at, consumed_at, created_at, updated_at" as const;

export const EXCHANGE_COLUMNS =
  "id, exchange_request_id, reservation_id, listing_id, requirement_id, producer_business_id, buyer_business_id, material_name, material_category, quantity, unit, price_per_unit, total_material_value, currency, status, completed_at, created_at, updated_at" as const;

export const BENCHMARK_COLUMNS =
  "exchange_request_id, exchange_id, buyer_business_id, currency, conventional_baseline_price_per_unit, estimated_transport_cost, estimated_processing_cost, actual_transport_cost, actual_processing_cost, conventional_baseline_total, estimated_buyer_savings, created_at, updated_at" as const;

const PARTY_EMBEDS =
  "producer:businesses!exchange_requests_producer_business_id_fkey(id, name, industry, city, country), buyer:businesses!exchange_requests_buyer_business_id_fkey(id, name, industry, city, country)" as const;

const COMPLETED_PARTY_EMBEDS =
  "producer:businesses!exchanges_producer_business_id_fkey(id, name, industry), buyer:businesses!exchanges_buyer_business_id_fkey(id, name, industry)" as const;

export interface PartySummary {
  id: string;
  name: string;
  industry: string;
  city?: string | null;
  country?: string;
}

export type ExchangeRequestRow = Omit<
  Database["public"]["Tables"]["exchange_requests"]["Row"],
  "requested_by" | "responded_by" | "cancelled_by"
> & {
  producer: PartySummary | null;
  buyer: PartySummary | null;
};

export type ReservationRow = Omit<
  Database["public"]["Tables"]["inventory_reservations"]["Row"],
  "reserved_by"
>;

export type CompletedExchangeRow = Omit<
  Database["public"]["Tables"]["exchanges"]["Row"],
  "completed_by"
> & {
  producer: PartySummary | null;
  buyer: PartySummary | null;
};

export type BuyerBenchmarkRow =
  Database["public"]["Tables"]["buyer_exchange_benchmarks"]["Row"];

export const EXCHANGES_PAGE_SIZE = 12;

export async function listExchangeRequests(params: {
  businessId: string;
  direction: "incoming" | "outgoing";
  status?: string;
  q?: string;
  page?: number;
}): Promise<{
  items: ExchangeRequestRow[];
  total: number;
  hasMore: boolean;
}> {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const from = (page - 1) * EXCHANGES_PAGE_SIZE;
  const to = from + EXCHANGES_PAGE_SIZE - 1;

  let query = supabase
    .from("exchange_requests")
    .select(`${EXCHANGE_REQUEST_COLUMNS}, ${PARTY_EMBEDS}`, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (params.direction === "incoming") {
    query = query.eq("producer_business_id", params.businessId);
  } else {
    query = query.eq("buyer_business_id", params.businessId);
  }

  if (
    params.status &&
    ["pending", "accepted", "rejected", "cancelled", "completed"].includes(
      params.status
    )
  ) {
    query = query.eq(
      "status",
      params.status as Database["public"]["Enums"]["exchange_request_status"]
    );
  }

  if (params.q) {
    const safe = params.q.replace(/[%,()*\\]/g, " ").trim().slice(0, 80);
    if (safe) {
      query = query.ilike("listing_material_name_snapshot", `%${safe}%`);
    }
  }

  const { data, count, error } = await query.range(from, to);
  if (error) {
    throw new Error("Unable to load exchange requests.");
  }

  const items = (data ?? []) as unknown as ExchangeRequestRow[];
  const total = count ?? items.length;
  return {
    items,
    total,
    hasMore: from + items.length < total,
  };
}

export async function getExchangeDetail(
  requestId: string,
  businessId: string
): Promise<{
  request: ExchangeRequestRow;
  reservation: ReservationRow | null;
  exchange: CompletedExchangeRow | null;
  buyerBenchmark: BuyerBenchmarkRow | null;
  listingCurrent: {
    id: string;
    title: string;
    status: string;
    unreserved_quantity: number | null;
    available_quantity: number;
    reserved_quantity: number;
    minimum_order_quantity: number;
    unit: Database["public"]["Enums"]["measurement_unit"];
  } | null;
} | null> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return null;
  const supabase = await createClient();

  const { data: reqData, error } = await supabase
    .from("exchange_requests")
    .select(`${EXCHANGE_REQUEST_COLUMNS}, ${PARTY_EMBEDS}`)
    .eq("id", requestId)
    .maybeSingle();

  if (error || !reqData) return null;
  const request = reqData as unknown as ExchangeRequestRow;

  const isProducer = request.producer_business_id === businessId;
  const isBuyer = request.buyer_business_id === businessId;
  if (!isProducer && !isBuyer) return null;

  const [resResult, exchResult, listingResult, benchmarkResult] =
    await Promise.all([
      supabase
        .from("inventory_reservations")
        .select(RESERVATION_COLUMNS)
        .eq("exchange_request_id", requestId)
        .maybeSingle(),
      supabase
        .from("exchanges")
        .select(`${EXCHANGE_COLUMNS}, ${COMPLETED_PARTY_EMBEDS}`)
        .eq("exchange_request_id", requestId)
        .maybeSingle(),
      supabase
        .from("waste_listings")
        .select(
          "id, title, status, unreserved_quantity, available_quantity, reserved_quantity, minimum_order_quantity, unit"
        )
        .eq("id", request.listing_id)
        .maybeSingle(),
      // Strictly query buyer-private benchmark ONLY when caller belongs to buyer business.
      isBuyer
        ? supabase
            .from("buyer_exchange_benchmarks")
            .select(BENCHMARK_COLUMNS)
            .eq("exchange_request_id", requestId)
            .eq("buyer_business_id", businessId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  return {
    request,
    reservation: (resResult.data as unknown as ReservationRow) ?? null,
    exchange: (exchResult.data as unknown as CompletedExchangeRow) ?? null,
    buyerBenchmark:
      isBuyer && benchmarkResult.data
        ? (benchmarkResult.data as unknown as BuyerBenchmarkRow)
        : null,
    listingCurrent: listingResult.data ?? null,
  };
}

export async function getExchangeDashboardCounts(businessId: string): Promise<{
  incomingPending: number;
  outgoingPending: number;
  activeAccepted: number;
  completedCount: number;
}> {
  const supabase = await createClient();
  const [incPend, outPend, acceptedProd, acceptedBuy, compProd, compBuy] =
    await Promise.all([
      supabase
        .from("exchange_requests")
        .select("id", { count: "exact", head: true })
        .eq("producer_business_id", businessId)
        .eq("status", "pending"),
      supabase
        .from("exchange_requests")
        .select("id", { count: "exact", head: true })
        .eq("buyer_business_id", businessId)
        .eq("status", "pending"),
      supabase
        .from("exchange_requests")
        .select("id", { count: "exact", head: true })
        .eq("producer_business_id", businessId)
        .eq("status", "accepted"),
      supabase
        .from("exchange_requests")
        .select("id", { count: "exact", head: true })
        .eq("buyer_business_id", businessId)
        .eq("status", "accepted"),
      supabase
        .from("exchanges")
        .select("id", { count: "exact", head: true })
        .eq("producer_business_id", businessId)
        .eq("status", "completed"),
      supabase
        .from("exchanges")
        .select("id", { count: "exact", head: true })
        .eq("buyer_business_id", businessId)
        .eq("status", "completed"),
    ]);

  return {
    incomingPending: incPend.count ?? 0,
    outgoingPending: outPend.count ?? 0,
    activeAccepted: (acceptedProd.count ?? 0) + (acceptedBuy.count ?? 0),
    completedCount: (compProd.count ?? 0) + (compBuy.count ?? 0),
  };
}

export async function getImpactData(businessId: string): Promise<{
  summaryRows: ImpactSummaryRow[];
  recentExchanges: CompletedExchangeRow[];
  buyerBenchmarksWithSavings: Array<{
    exchange_id: string | null;
    currency: string;
    estimated_buyer_savings: number | null;
  }>;
}> {
  const supabase = await createClient();
  const [summaryRes, exchangesRes, benchRes] = await Promise.all([
    supabase
      .from("impact_summary_by_unit")
      .select(
        "business_id, role, unit, currency, completed_exchange_count, total_quantity_exchanged, total_material_value, total_estimated_buyer_savings"
      )
      .eq("business_id", businessId),
    supabase
      .from("exchanges")
      .select(`${EXCHANGE_COLUMNS}, ${COMPLETED_PARTY_EMBEDS}`)
      .eq("status", "completed")
      .or(
        `producer_business_id.eq.${businessId},buyer_business_id.eq.${businessId}`
      )
      .order("completed_at", { ascending: false })
      .limit(100),
    supabase
      .from("buyer_exchange_benchmarks")
      .select("exchange_id, currency, estimated_buyer_savings")
      .eq("buyer_business_id", businessId)
      .not("exchange_id", "is", null),
  ]);

  return {
    summaryRows: (summaryRes.data ?? []) as unknown as ImpactSummaryRow[],
    recentExchanges: (exchangesRes.data ?? []) as unknown as CompletedExchangeRow[],
    buyerBenchmarksWithSavings: benchRes.data ?? [],
  };
}
