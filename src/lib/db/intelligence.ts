import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

export const RECOMMENDATION_COLUMNS =
  "id, business_id, recommendation_type, source_listing_id, source_requirement_id, source_material_id, payload, is_hypothetical, status, converted_listing_id, converted_requirement_id, model_id, confirmed_at, created_at, updated_at" as const;

export type RecommendationRow = Omit<
  Database["public"]["Tables"]["discovery_recommendations"]["Row"],
  "created_by" | "confirmed_by"
>;

export async function getRecentRecommendations(
  businessId: string,
  recommendationType: Database["public"]["Enums"]["recommendation_type"],
  limit = 24
): Promise<RecommendationRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("discovery_recommendations")
    .select(RECOMMENDATION_COLUMNS)
    .eq("business_id", businessId)
    .eq("recommendation_type", recommendationType)
    .neq("status", "dismissed")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    return [];
  }
  return (data ?? []) as unknown as RecommendationRow[];
}

export async function getRecommendationById(
  businessId: string,
  recommendationId: string
): Promise<RecommendationRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("discovery_recommendations")
    .select(RECOMMENDATION_COLUMNS)
    .eq("id", recommendationId)
    .eq("business_id", businessId)
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as RecommendationRow;
}

export async function getRecommendationCount(
  businessId: string
): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("discovery_recommendations")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .neq("status", "dismissed");
  return count ?? 0;
}
