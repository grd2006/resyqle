-- Resyqle Migration 009: Explicit Least-Privilege Grants and Row Level Security (RLS)
-- Automatic API grants are disabled on the target Supabase project.
-- Anonymous (`anon`) database access is denied by default.
-- Authenticated access is strictly scoped via non-recursive RLS policies.

-- ============================================================================
-- 1. Reset default privileges on public schema objects
-- ============================================================================

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Allow authenticated role to access schema and resolve enums.
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT USAGE ON SCHEMA extensions TO authenticated, service_role;

-- Service role keeps full access for explicitly justified backend jobs.
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- ============================================================================
-- 2. Explicit table & view grants for `authenticated`
-- ============================================================================

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
-- Restrict internal `created_by` user UUID exposure at the database layer.
GRANT SELECT (
  id, name, slug, industry, business_type, description,
  is_producer, is_buyer, city, state_region, country, postal_code,
  latitude, longitude, is_published, is_synthetic, created_at, updated_at
) ON public.businesses TO authenticated;
GRANT UPDATE (
  name, slug, industry, business_type, description,
  is_producer, is_buyer, city, state_region, country, postal_code,
  latitude, longitude, is_published
) ON public.businesses TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.business_private_details TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_members TO authenticated;

GRANT SELECT ON public.materials TO authenticated;
GRANT SELECT ON public.material_applications TO authenticated;
GRANT SELECT ON public.material_substitutions TO authenticated;

GRANT SELECT (
  id, business_id, material_id, material_name, material_category, title, description,
  unit, available_quantity, reserved_quantity, unreserved_quantity,
  minimum_order_quantity, estimated_generation_quantity, generation_frequency,
  price_per_unit, currency, city, state_region, country, latitude, longitude,
  status, is_synthetic, embedding, embedding_model, embedding_updated_at,
  created_at, updated_at
) ON public.waste_listings TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.waste_listings TO authenticated;

GRANT SELECT (
  id, business_id, material_id, title, requested_material, material_category,
  intended_application, description, required_quantity, unit,
  target_price_per_unit, max_total_budget,
  currency, acceptable_alternatives, city, state_region, country, max_distance_km,
  status, is_synthetic, embedding, embedding_model, embedding_updated_at,
  created_at, updated_at
) ON public.buyer_requirements TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.buyer_requirements TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.discovery_recommendations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.matches TO authenticated;

-- Exchange & inventory tables are READ-ONLY to authenticated clients.
-- All mutations MUST go through atomic SECURITY DEFINER RPCs.
GRANT SELECT ON public.exchange_requests TO authenticated;
GRANT SELECT ON public.inventory_reservations TO authenticated;
GRANT SELECT ON public.exchanges TO authenticated;
-- Buyer-private procurement benchmarks (RLS restricts strictly to buyer business members).
GRANT SELECT ON public.buyer_exchange_benchmarks TO authenticated;

GRANT SELECT ON public.impact_summary_by_unit TO authenticated;

-- ============================================================================
-- 3. Explicit function execute grants
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.unit_dimension(public.measurement_unit) TO authenticated;
GRANT EXECUTE ON FUNCTION public.convert_quantity(numeric, public.measurement_unit, public.measurement_unit) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_quantity_eligible(numeric, public.measurement_unit, numeric, numeric, public.measurement_unit) TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_business_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_business_role(uuid, public.business_role[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_business_published(uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION public.create_business_with_owner(
  text, text, text, text, text, boolean, boolean, text, text, text
) TO authenticated;

GRANT EXECUTE ON FUNCTION public.create_exchange_request(
  uuid, uuid, numeric, public.measurement_unit, uuid, numeric, boolean, numeric, numeric, numeric, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_exchange_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_exchange_request(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_exchange_request(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_exchange(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_buyer_exchange_benchmark(uuid, numeric, numeric, numeric) TO authenticated;

GRANT EXECUTE ON FUNCTION public.match_waste_listings_semantic(
  extensions.vector(768), text, numeric, public.measurement_unit, numeric, text, integer
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.match_buyer_requirements_semantic(
  extensions.vector(768), text, text, integer
) TO authenticated;

-- ============================================================================
-- 4. Enable RLS on every application table
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_private_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_substitutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waste_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discovery_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchanges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_exchange_benchmarks ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS Policies
-- ============================================================================

-- profiles: strictly private to the owning auth user.
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- businesses: published public-safe profile visible to authenticated users;
-- unpublished visible only to members. Creation goes through create_business_with_owner RPC.
CREATE POLICY businesses_select_published_or_member ON public.businesses
  FOR SELECT TO authenticated
  USING (is_published = true OR public.is_business_member(id));

CREATE POLICY businesses_update_admin ON public.businesses
  FOR UPDATE TO authenticated
  USING (public.has_business_role(id, ARRAY['owner', 'admin']::public.business_role[]))
  WITH CHECK (public.has_business_role(id, ARRAY['owner', 'admin']::public.business_role[]));

-- business_private_details: strictly private to members of that business.
CREATE POLICY business_private_select_member ON public.business_private_details
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY business_private_insert_admin ON public.business_private_details
  FOR INSERT TO authenticated
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']::public.business_role[]));

CREATE POLICY business_private_update_admin ON public.business_private_details
  FOR UPDATE TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']::public.business_role[]))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']::public.business_role[]));

-- business_members: non-recursive membership visibility and role management.
CREATE POLICY business_members_select_own_or_coworker ON public.business_members
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_business_member(business_id));

CREATE POLICY business_members_insert_owner_admin ON public.business_members
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_business_role(business_id, ARRAY['owner', 'admin']::public.business_role[])
    AND (role <> 'owner'::public.business_role OR public.has_business_role(business_id, ARRAY['owner']::public.business_role[]))
  );

CREATE POLICY business_members_update_owner ON public.business_members
  FOR UPDATE TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner']::public.business_role[]))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner']::public.business_role[]));

CREATE POLICY business_members_delete_owner_or_self ON public.business_members
  FOR DELETE TO authenticated
  USING (
    public.has_business_role(business_id, ARRAY['owner']::public.business_role[])
    OR (user_id = (SELECT auth.uid()) AND role <> 'owner'::public.business_role)
  );

-- material knowledge: read-only catalog for authenticated users.
-- Writes are performed via migrations or trusted service-role workflows.
CREATE POLICY materials_select_authenticated ON public.materials
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY material_applications_select_authenticated ON public.material_applications
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY material_substitutions_select_authenticated ON public.material_substitutions
  FOR SELECT TO authenticated
  USING (true);

-- waste_listings: active listings of published businesses visible to authenticated users;
-- draft/paused/fulfilled/archived visible only to owning business members.
CREATE POLICY waste_listings_select_visible ON public.waste_listings
  FOR SELECT TO authenticated
  USING (
    public.is_business_member(business_id)
    OR (status = 'active'::public.listing_status AND public.is_business_published(business_id))
  );

CREATE POLICY waste_listings_insert_member ON public.waste_listings
  FOR INSERT TO authenticated
  WITH CHECK (public.is_business_member(business_id));

CREATE POLICY waste_listings_update_member ON public.waste_listings
  FOR UPDATE TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

CREATE POLICY waste_listings_delete_owner_admin ON public.waste_listings
  FOR DELETE TO authenticated
  USING (
    public.has_business_role(business_id, ARRAY['owner', 'admin']::public.business_role[])
    AND status IN ('draft'::public.listing_status, 'archived'::public.listing_status)
    AND reserved_quantity = 0
  );

-- buyer_requirements: active requirements of published businesses visible to authenticated users;
-- non-active visible only to owning business members.
CREATE POLICY buyer_requirements_select_visible ON public.buyer_requirements
  FOR SELECT TO authenticated
  USING (
    public.is_business_member(business_id)
    OR (status = 'active'::public.requirement_status AND public.is_business_published(business_id))
  );

CREATE POLICY buyer_requirements_insert_member ON public.buyer_requirements
  FOR INSERT TO authenticated
  WITH CHECK (public.is_business_member(business_id));

CREATE POLICY buyer_requirements_update_member ON public.buyer_requirements
  FOR UPDATE TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

CREATE POLICY buyer_requirements_delete_owner_admin ON public.buyer_requirements
  FOR DELETE TO authenticated
  USING (
    public.has_business_role(business_id, ARRAY['owner', 'admin']::public.business_role[])
    AND status IN ('draft'::public.requirement_status, 'archived'::public.requirement_status)
  );

-- discovery_recommendations: strictly private to owning business members.
CREATE POLICY discovery_recommendations_select_member ON public.discovery_recommendations
  FOR SELECT TO authenticated
  USING (public.is_business_member(business_id));

CREATE POLICY discovery_recommendations_insert_member ON public.discovery_recommendations
  FOR INSERT TO authenticated
  WITH CHECK (public.is_business_member(business_id));

CREATE POLICY discovery_recommendations_update_member ON public.discovery_recommendations
  FOR UPDATE TO authenticated
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

CREATE POLICY discovery_recommendations_delete_owner_admin ON public.discovery_recommendations
  FOR DELETE TO authenticated
  USING (public.has_business_role(business_id, ARRAY['owner', 'admin']::public.business_role[]));

-- matches: visible/manageable only by members of either the listing or requirement business.
CREATE POLICY matches_select_participant ON public.matches
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.waste_listings wl
      WHERE wl.id = matches.listing_id AND public.is_business_member(wl.business_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.buyer_requirements br
      WHERE br.id = matches.requirement_id AND public.is_business_member(br.business_id)
    )
  );

-- Insert requires owning one side AND the other side being either owned or publicly active.
CREATE POLICY matches_insert_participant ON public.matches
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      EXISTS (
        SELECT 1 FROM public.waste_listings wl
        WHERE wl.id = matches.listing_id AND public.is_business_member(wl.business_id)
      )
      AND EXISTS (
        SELECT 1 FROM public.buyer_requirements br
        WHERE br.id = matches.requirement_id
          AND (
            public.is_business_member(br.business_id)
            OR (br.status = 'active'::public.requirement_status AND public.is_business_published(br.business_id))
          )
      )
    )
    OR (
      EXISTS (
        SELECT 1 FROM public.buyer_requirements br
        WHERE br.id = matches.requirement_id AND public.is_business_member(br.business_id)
      )
      AND EXISTS (
        SELECT 1 FROM public.waste_listings wl
        WHERE wl.id = matches.listing_id
          AND (
            public.is_business_member(wl.business_id)
            OR (wl.status = 'active'::public.listing_status AND public.is_business_published(wl.business_id))
          )
      )
    )
  );

CREATE POLICY matches_update_participant ON public.matches
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.waste_listings wl
      WHERE wl.id = matches.listing_id AND public.is_business_member(wl.business_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.buyer_requirements br
      WHERE br.id = matches.requirement_id AND public.is_business_member(br.business_id)
    )
  )
  WITH CHECK (
    (
      EXISTS (
        SELECT 1 FROM public.waste_listings wl
        WHERE wl.id = matches.listing_id AND public.is_business_member(wl.business_id)
      )
      AND EXISTS (
        SELECT 1 FROM public.buyer_requirements br
        WHERE br.id = matches.requirement_id
          AND (
            public.is_business_member(br.business_id)
            OR (br.status = 'active'::public.requirement_status AND public.is_business_published(br.business_id))
          )
      )
    )
    OR (
      EXISTS (
        SELECT 1 FROM public.buyer_requirements br
        WHERE br.id = matches.requirement_id AND public.is_business_member(br.business_id)
      )
      AND EXISTS (
        SELECT 1 FROM public.waste_listings wl
        WHERE wl.id = matches.listing_id
          AND (
            public.is_business_member(wl.business_id)
            OR (wl.status = 'active'::public.listing_status AND public.is_business_published(wl.business_id))
          )
      )
    )
  );

CREATE POLICY matches_delete_participant ON public.matches
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.waste_listings wl
      WHERE wl.id = matches.listing_id AND public.is_business_member(wl.business_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.buyer_requirements br
      WHERE br.id = matches.requirement_id AND public.is_business_member(br.business_id)
    )
  );

-- exchange_requests: read-only for participating businesses only.
-- Mutations happen strictly via atomic RPCs.
CREATE POLICY exchange_requests_select_participant ON public.exchange_requests
  FOR SELECT TO authenticated
  USING (
    public.is_business_member(producer_business_id)
    OR public.is_business_member(buyer_business_id)
  );

-- inventory_reservations: read-only for participating businesses only.
CREATE POLICY inventory_reservations_select_participant ON public.inventory_reservations
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.exchange_requests er
      WHERE er.id = inventory_reservations.exchange_request_id
        AND (
          public.is_business_member(er.producer_business_id)
          OR public.is_business_member(er.buyer_business_id)
        )
    )
  );

-- exchanges: immutable completed history; read-only for participating businesses only.
CREATE POLICY exchanges_select_participant ON public.exchanges
  FOR SELECT TO authenticated
  USING (
    public.is_business_member(producer_business_id)
    OR public.is_business_member(buyer_business_id)
  );

-- buyer_exchange_benchmarks: strictly private to buyer business members ONLY.
-- Producers can NEVER read or mutate buyer baseline prices, costs, or savings.
CREATE POLICY buyer_exchange_benchmarks_select_buyer ON public.buyer_exchange_benchmarks
  FOR SELECT TO authenticated
  USING (public.is_business_member(buyer_business_id));
