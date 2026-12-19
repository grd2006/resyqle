import "server-only";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

/**
 * Centralized explicit column lists.
 *
 * SECURITY (Phase 2.1):
 * `created_by` on `businesses`, `waste_listings`, and `buyer_requirements`
 * and `conventional_baseline_price_per_unit` on `buyer_requirements` are
 * excluded from `authenticated` SELECT grants. NEVER use `.select("*")` on
 * those tables.
 */
export const BUSINESS_PUBLIC_COLUMNS =
  "id, name, slug, industry, business_type, description, is_producer, is_buyer, city, state_region, country, postal_code, latitude, longitude, is_published, is_synthetic, created_at, updated_at" as const;

export const BUSINESS_PRIVATE_COLUMNS =
  "business_id, contact_email, contact_phone, website_url, street_address, raw_materials_used, operational_processes, operational_notes, created_at, updated_at" as const;

export const PROFILE_COLUMNS =
  "id, full_name, job_title, phone, avatar_url, created_at, updated_at" as const;

export type PublicBusiness = Omit<
  Database["public"]["Tables"]["businesses"]["Row"],
  "created_by"
>;
export type BusinessPrivateDetails =
  Database["public"]["Tables"]["business_private_details"]["Row"];
export type UserProfile = Database["public"]["Tables"]["profiles"]["Row"];
export type BusinessRole = Database["public"]["Enums"]["business_role"];

export interface BusinessMembershipSummary {
  id: string;
  business_id: string;
  role: BusinessRole;
  created_at: string;
}

export interface ActiveBusinessContext {
  userId: string;
  email: string;
  profile: UserProfile | null;
  membership: BusinessMembershipSummary;
  membershipsCount: number;
  business: PublicBusiness;
  privateDetails: BusinessPrivateDetails | null;
}

export interface DashboardCounts {
  wasteListings: number;
  buyerRequirements: number;
  exchangeRequests: number;
  completedExchanges: number;
}

/**
 * Verifies the caller via Supabase Auth server-side (`getUser()`).
 *
 * Calls `await connection()` first so Next.js 16 Cache Components + Partial
 * Prefetching defer execution to request time before `@supabase/auth-js`
 * reads `Date.now()` for JWT expiry checks. Never caches user sessions.
 */
export async function getAuthenticatedUser() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
}

export async function getUserProfile(
  userId: string
): Promise<UserProfile | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new Error("Unable to load user profile.");
  }

  return data;
}

/**
 * Fetches business memberships ordered deterministically by creation time.
 */
export async function getUserBusinessMemberships(
  userId: string
): Promise<BusinessMembershipSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_members")
    .select("id, business_id, role, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error("Unable to load business memberships.");
  }

  return data ?? [];
}

/**
 * Loads the authenticated user's authoritative business context.
 * Returns `null` if the user has not completed onboarding yet.
 */
export async function getActiveBusinessContext(
  userId: string,
  email: string
): Promise<ActiveBusinessContext | null> {
  const memberships = await getUserBusinessMemberships(userId);
  if (memberships.length === 0) {
    return null;
  }

  const membership = memberships[0];
  const supabase = await createClient();

  const [profileRes, businessRes, privateRes] = await Promise.all([
    supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("businesses")
      .select(BUSINESS_PUBLIC_COLUMNS)
      .eq("id", membership.business_id)
      .maybeSingle(),
    supabase
      .from("business_private_details")
      .select(BUSINESS_PRIVATE_COLUMNS)
      .eq("business_id", membership.business_id)
      .maybeSingle(),
  ]);

  if (businessRes.error || !businessRes.data) {
    throw new Error("Unable to load business profile.");
  }

  return {
    userId,
    email,
    profile: profileRes.data ?? null,
    membership,
    membershipsCount: memberships.length,
    business: businessRes.data,
    privateDetails: privateRes.data ?? null,
  };
}

/**
 * Queries real authorized aggregate counts for the dashboard.
 * Returns exact zeros when no records exist — never fabricates metrics.
 */
export async function getDashboardCounts(
  businessId: string
): Promise<DashboardCounts> {
  const supabase = await createClient();

  const [listings, requirements, requests, exchanges] = await Promise.all([
    supabase
      .from("waste_listings")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId),
    supabase
      .from("buyer_requirements")
      .select("id", { count: "exact", head: true })
      .eq("business_id", businessId),
    supabase
      .from("exchange_requests")
      .select("id", { count: "exact", head: true })
      .or(
        `producer_business_id.eq.${businessId},buyer_business_id.eq.${businessId}`
      ),
    supabase
      .from("exchanges")
      .select("id", { count: "exact", head: true })
      .or(
        `producer_business_id.eq.${businessId},buyer_business_id.eq.${businessId}`
      ),
  ]);

  return {
    wasteListings: listings.count ?? 0,
    buyerRequirements: requirements.count ?? 0,
    exchangeRequests: requests.count ?? 0,
    completedExchanges: exchanges.count ?? 0,
  };
}
