-- Resyqle Migration 007: Database Functions, Triggers, Semantic Search & Impact View
-- All SECURITY DEFINER functions use safe empty search_path and schema-qualified objects.
-- All atomic exchange mutations lock rows with FOR UPDATE to prevent race conditions,
-- double-deduction, double-release, and over-allocation.

-- ============================================================================
-- 1. Deterministic measurement unit helpers (dimension-safe, no density guesses)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.unit_dimension(p_unit public.measurement_unit)
RETURNS public.measurement_dimension
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
  SELECT CASE p_unit
    WHEN 'g'::public.measurement_unit THEN 'mass'::public.measurement_dimension
    WHEN 'kg'::public.measurement_unit THEN 'mass'::public.measurement_dimension
    WHEN 't'::public.measurement_unit THEN 'mass'::public.measurement_dimension
    WHEN 'ml'::public.measurement_unit THEN 'volume'::public.measurement_dimension
    WHEN 'l'::public.measurement_unit THEN 'volume'::public.measurement_dimension
    WHEN 'm3'::public.measurement_unit THEN 'volume'::public.measurement_dimension
    WHEN 'unit'::public.measurement_unit THEN 'count'::public.measurement_dimension
  END;
$$;

CREATE OR REPLACE FUNCTION public.convert_quantity(
  p_quantity numeric,
  p_from public.measurement_unit,
  p_to public.measurement_unit
)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
DECLARE
  v_from_dim public.measurement_dimension;
  v_to_dim public.measurement_dimension;
  v_from_factor numeric;
  v_to_factor numeric;
BEGIN
  v_from_dim := public.unit_dimension(p_from);
  v_to_dim := public.unit_dimension(p_to);

  IF v_from_dim <> v_to_dim THEN
    RAISE EXCEPTION 'Incompatible measurement unit dimensions: % (%) cannot be converted to % (%)',
      p_from, v_from_dim, p_to, v_to_dim
      USING ERRCODE = '22023';
  END IF;

  IF p_from = p_to THEN
    RETURN p_quantity;
  END IF;

  -- Factors relative to canonical base unit per dimension (mass: kg, volume: l, count: unit).
  v_from_factor := CASE p_from
    WHEN 'g'::public.measurement_unit THEN 0.001
    WHEN 'kg'::public.measurement_unit THEN 1
    WHEN 't'::public.measurement_unit THEN 1000
    WHEN 'ml'::public.measurement_unit THEN 0.001
    WHEN 'l'::public.measurement_unit THEN 1
    WHEN 'm3'::public.measurement_unit THEN 1000
    WHEN 'unit'::public.measurement_unit THEN 1
  END;

  v_to_factor := CASE p_to
    WHEN 'g'::public.measurement_unit THEN 0.001
    WHEN 'kg'::public.measurement_unit THEN 1
    WHEN 't'::public.measurement_unit THEN 1000
    WHEN 'ml'::public.measurement_unit THEN 0.001
    WHEN 'l'::public.measurement_unit THEN 1
    WHEN 'm3'::public.measurement_unit THEN 1000
    WHEN 'unit'::public.measurement_unit THEN 1
  END;

  RETURN (p_quantity * v_from_factor) / v_to_factor;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_quantity_eligible(
  p_required_qty numeric,
  p_required_unit public.measurement_unit,
  p_moq numeric,
  p_unreserved_qty numeric,
  p_listing_unit public.measurement_unit
)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_normalized numeric;
BEGIN
  IF p_required_qty IS NULL OR p_required_unit IS NULL
     OR p_moq IS NULL OR p_unreserved_qty IS NULL OR p_listing_unit IS NULL THEN
    RETURN false;
  END IF;

  IF p_required_qty <= 0 OR p_moq <= 0 OR p_unreserved_qty < 0 THEN
    RETURN false;
  END IF;

  IF public.unit_dimension(p_required_unit) <> public.unit_dimension(p_listing_unit) THEN
    RETURN false;
  END IF;

  v_normalized := public.convert_quantity(p_required_qty, p_required_unit, p_listing_unit);
  RETURN v_normalized >= p_moq AND v_normalized <= p_unreserved_qty;
END;
$$;

-- ============================================================================
-- 2. Non-recursive authorization helpers (SECURITY DEFINER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_business_member(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = p_business_id
      AND bm.user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.has_business_role(
  p_business_id uuid,
  p_roles public.business_role[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = p_business_id
      AND bm.user_id = (SELECT auth.uid())
      AND bm.role = ANY (p_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_business_published(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.businesses b
    WHERE b.id = p_business_id
      AND b.is_published = true
  );
$$;

-- ============================================================================
-- 3. Protected field integrity triggers
-- ============================================================================

CREATE OR REPLACE FUNCTION public.protect_listing_inventory_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_allow_mutation boolean :=
    COALESCE(pg_catalog.current_setting('app.allow_inventory_mutation', true), '') = 'true';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.reserved_quantity <> 0 AND NOT v_allow_mutation THEN
      RAISE EXCEPTION 'reserved_quantity must be 0 when creating a listing'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.business_id IS DISTINCT FROM OLD.business_id THEN
    RAISE EXCEPTION 'Listing business_id cannot be reassigned'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.reserved_quantity IS DISTINCT FROM OLD.reserved_quantity AND NOT v_allow_mutation THEN
    RAISE EXCEPTION 'reserved_quantity can only be modified by atomic exchange functions'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.reserved_quantity > 0 AND NEW.unit IS DISTINCT FROM OLD.unit THEN
    RAISE EXCEPTION 'Cannot change listing unit while active inventory reservations exist'
      USING ERRCODE = '22023';
  END IF;

  IF NEW.available_quantity < NEW.reserved_quantity THEN
    RAISE EXCEPTION 'available_quantity (%) cannot be reduced below reserved_quantity (%)',
      NEW.available_quantity, NEW.reserved_quantity
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_waste_listings_inventory ON public.waste_listings;
CREATE TRIGGER protect_waste_listings_inventory
  BEFORE INSERT OR UPDATE ON public.waste_listings
  FOR EACH ROW EXECUTE FUNCTION public.protect_listing_inventory_fields();

CREATE OR REPLACE FUNCTION public.protect_requirement_owner()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.business_id IS DISTINCT FROM OLD.business_id THEN
    RAISE EXCEPTION 'Requirement business_id cannot be reassigned'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_buyer_requirements_owner ON public.buyer_requirements;
CREATE TRIGGER protect_buyer_requirements_owner
  BEFORE UPDATE ON public.buyer_requirements
  FOR EACH ROW EXECUTE FUNCTION public.protect_requirement_owner();

-- Concurrency-safe safeguard preventing removal or demotion of the last owner.
-- Locks the parent business row to serialize simultaneous membership changes.
CREATE OR REPLACE FUNCTION public.protect_last_business_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_exists boolean;
  v_remaining_owners integer;
BEGIN
  IF OLD.role <> 'owner'::public.business_role THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.role = 'owner'::public.business_role
     AND NEW.business_id = OLD.business_id THEN
    RETURN NEW;
  END IF;

  -- Serialize competing membership changes for the same business.
  SELECT true INTO v_business_exists
  FROM public.businesses b
  WHERE b.id = OLD.business_id
  FOR UPDATE;

  -- Allow cascading deletes when the parent business itself is being removed.
  IF NOT COALESCE(v_business_exists, false) THEN
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
  END IF;

  SELECT COUNT(*)::integer INTO v_remaining_owners
  FROM public.business_members bm
  WHERE bm.business_id = OLD.business_id
    AND bm.role = 'owner'::public.business_role
    AND bm.id <> OLD.id;

  IF v_remaining_owners < 1 THEN
    RAISE EXCEPTION 'Cannot remove or demote the last owner of business %', OLD.business_id
      USING ERRCODE = '22023';
  END IF;

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$;

DROP TRIGGER IF EXISTS protect_business_members_last_owner ON public.business_members;
CREATE TRIGGER protect_business_members_last_owner
  BEFORE DELETE OR UPDATE OF role, business_id ON public.business_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_last_business_owner();

-- ============================================================================
-- 4. Atomic business onboarding helper
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_business_with_owner(
  p_name text,
  p_slug text,
  p_industry text,
  p_business_type text,
  p_country text,
  p_is_producer boolean,
  p_is_buyer boolean,
  p_description text DEFAULT NULL,
  p_city text DEFAULT NULL,
  p_state_region text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_business_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT (COALESCE(p_is_producer, false) OR COALESCE(p_is_buyer, false)) THEN
    RAISE EXCEPTION 'Business must be a producer, a buyer, or both' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.businesses (
    name,
    slug,
    industry,
    business_type,
    country,
    is_producer,
    is_buyer,
    description,
    city,
    state_region,
    created_by
  )
  VALUES (
    pg_catalog.btrim(p_name),
    pg_catalog.lower(pg_catalog.btrim(p_slug)),
    pg_catalog.btrim(p_industry),
    pg_catalog.btrim(p_business_type),
    pg_catalog.btrim(p_country),
    p_is_producer,
    p_is_buyer,
    NULLIF(pg_catalog.btrim(COALESCE(p_description, '')), ''),
    NULLIF(pg_catalog.btrim(COALESCE(p_city, '')), ''),
    NULLIF(pg_catalog.btrim(COALESCE(p_state_region, '')), ''),
    v_user_id
  )
  RETURNING id INTO v_business_id;

  INSERT INTO public.business_members (business_id, user_id, role)
  VALUES (v_business_id, v_user_id, 'owner'::public.business_role);

  INSERT INTO public.business_private_details (business_id)
  VALUES (v_business_id)
  ON CONFLICT (business_id) DO NOTHING;

  RETURN v_business_id;
END;
$$;

-- ============================================================================
-- 5. Atomic Exchange & Inventory Lifecycle RPCs
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_exchange_request(
  p_listing_id uuid,
  p_buyer_business_id uuid,
  p_requested_quantity numeric,
  p_requested_unit public.measurement_unit,
  p_requirement_id uuid DEFAULT NULL,
  p_usable_yield_fraction numeric DEFAULT NULL,
  p_is_usable_quantity boolean DEFAULT false,
  p_estimated_transport_cost numeric DEFAULT NULL,
  p_estimated_processing_cost numeric DEFAULT NULL,
  p_conventional_baseline_price_per_unit numeric DEFAULT NULL,
  p_message text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_listing public.waste_listings%ROWTYPE;
  v_req_business_id uuid;
  v_gross_requested numeric;
  v_agreed_qty_in_listing_unit numeric;
  v_request_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_business_member(p_buyer_business_id) THEN
    RAISE EXCEPTION 'Caller is not authorized for buyer business %', p_buyer_business_id
      USING ERRCODE = '42501';
  END IF;

  IF p_requested_quantity IS NULL OR p_requested_quantity <= 0 THEN
    RAISE EXCEPTION 'requested_quantity must be positive' USING ERRCODE = '22023';
  END IF;

  IF p_usable_yield_fraction IS NOT NULL AND (p_usable_yield_fraction <= 0 OR p_usable_yield_fraction > 1) THEN
    RAISE EXCEPTION 'usable_yield_fraction must be in (0, 1]' USING ERRCODE = '22023';
  END IF;

  IF p_estimated_transport_cost IS NOT NULL AND p_estimated_transport_cost < 0 THEN
    RAISE EXCEPTION 'estimated_transport_cost cannot be negative' USING ERRCODE = '22023';
  END IF;

  IF p_estimated_processing_cost IS NOT NULL AND p_estimated_processing_cost < 0 THEN
    RAISE EXCEPTION 'estimated_processing_cost cannot be negative' USING ERRCODE = '22023';
  END IF;

  IF p_conventional_baseline_price_per_unit IS NOT NULL AND p_conventional_baseline_price_per_unit < 0 THEN
    RAISE EXCEPTION 'conventional_baseline_price_per_unit cannot be negative' USING ERRCODE = '22023';
  END IF;

  SELECT wl.*
  INTO v_listing
  FROM public.waste_listings wl
  WHERE wl.id = p_listing_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Waste listing not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.status <> 'active'::public.listing_status
     OR NOT public.is_business_published(v_listing.business_id) THEN
    RAISE EXCEPTION 'Waste listing is not active or not published' USING ERRCODE = '22023';
  END IF;

  IF v_listing.business_id = p_buyer_business_id THEN
    RAISE EXCEPTION 'A business cannot submit an exchange request against its own listing'
      USING ERRCODE = '22023';
  END IF;

  IF p_requirement_id IS NOT NULL THEN
    SELECT br.business_id
    INTO v_req_business_id
    FROM public.buyer_requirements br
    WHERE br.id = p_requirement_id;

    IF NOT FOUND OR v_req_business_id <> p_buyer_business_id THEN
      RAISE EXCEPTION 'Referenced buyer requirement does not belong to buyer business'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Yield-adjusted gross quantity check (ceil to 4 decimal places so usable target is met).
  IF COALESCE(p_is_usable_quantity, false) AND p_usable_yield_fraction IS NOT NULL THEN
    v_gross_requested := pg_catalog.ceil((p_requested_quantity / p_usable_yield_fraction) * 10000.0) / 10000.0;
  ELSE
    v_gross_requested := p_requested_quantity;
  END IF;

  -- Converts and raises on incompatible measurement dimensions.
  v_agreed_qty_in_listing_unit := pg_catalog.ceil(
    public.convert_quantity(v_gross_requested, p_requested_unit, v_listing.unit) * 10000.0
  ) / 10000.0;

  IF NOT public.is_quantity_eligible(
    v_agreed_qty_in_listing_unit,
    v_listing.unit,
    v_listing.minimum_order_quantity,
    v_listing.available_quantity - v_listing.reserved_quantity,
    v_listing.unit
  ) THEN
    RAISE EXCEPTION 'Requested quantity (% %) does not satisfy MOQ (%) <= qty <= unreserved stock (%)',
      v_agreed_qty_in_listing_unit,
      v_listing.unit,
      v_listing.minimum_order_quantity,
      v_listing.available_quantity - v_listing.reserved_quantity
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.exchange_requests (
    listing_id,
    requirement_id,
    producer_business_id,
    buyer_business_id,
    requested_quantity,
    requested_unit,
    listing_material_name_snapshot,
    listing_unit_snapshot,
    agreed_quantity_in_listing_unit,
    agreed_price_per_unit,
    currency,
    usable_yield_fraction,
    message,
    status,
    requested_by
  )
  VALUES (
    v_listing.id,
    p_requirement_id,
    v_listing.business_id,
    p_buyer_business_id,
    p_requested_quantity,
    p_requested_unit,
    v_listing.material_name,
    v_listing.unit,
    v_agreed_qty_in_listing_unit,
    v_listing.price_per_unit,
    v_listing.currency,
    p_usable_yield_fraction,
    NULLIF(pg_catalog.btrim(COALESCE(p_message, '')), ''),
    'pending'::public.exchange_request_status,
    v_user_id
  )
  RETURNING id INTO v_request_id;

  -- Store buyer-private procurement benchmark separately so producers cannot access it.
  IF p_conventional_baseline_price_per_unit IS NOT NULL
     OR p_estimated_transport_cost IS NOT NULL
     OR p_estimated_processing_cost IS NOT NULL THEN
    INSERT INTO public.buyer_exchange_benchmarks (
      exchange_request_id,
      buyer_business_id,
      currency,
      conventional_baseline_price_per_unit,
      estimated_transport_cost,
      estimated_processing_cost
    )
    VALUES (
      v_request_id,
      p_buyer_business_id,
      v_listing.currency,
      p_conventional_baseline_price_per_unit,
      p_estimated_transport_cost,
      p_estimated_processing_cost
    );
  END IF;

  RETURN v_request_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.accept_exchange_request(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_req public.exchange_requests%ROWTYPE;
  v_listing public.waste_listings%ROWTYPE;
  v_unreserved numeric;
  v_reservation_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- Lock request row first to serialize competing accept/reject/cancel calls.
  SELECT er.*
  INTO v_req
  FROM public.exchange_requests er
  WHERE er.id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exchange request not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_business_member(v_req.producer_business_id) THEN
    RAISE EXCEPTION 'Only producer business members may accept this exchange request'
      USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'pending'::public.exchange_request_status THEN
    RAISE EXCEPTION 'Only pending exchange requests can be accepted (current status: %)', v_req.status
      USING ERRCODE = '22023';
  END IF;

  -- Lock listing row to serialize concurrent reservations against the same stock.
  SELECT wl.*
  INTO v_listing
  FROM public.waste_listings wl
  WHERE wl.id = v_req.listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced waste listing not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_listing.status <> 'active'::public.listing_status THEN
    RAISE EXCEPTION 'Waste listing is not active (current status: %)', v_listing.status
      USING ERRCODE = '22023';
  END IF;

  IF v_listing.unit <> v_req.listing_unit_snapshot THEN
    RAISE EXCEPTION 'Listing unit changed after request creation; cannot safely reserve inventory'
      USING ERRCODE = '22023';
  END IF;

  v_unreserved := v_listing.available_quantity - v_listing.reserved_quantity;

  IF NOT public.is_quantity_eligible(
    v_req.agreed_quantity_in_listing_unit,
    v_req.listing_unit_snapshot,
    v_listing.minimum_order_quantity,
    v_unreserved,
    v_listing.unit
  ) THEN
    RAISE EXCEPTION 'Insufficient unreserved stock or MOQ violation (MOQ: %, requested: %, unreserved: % %)',
      v_listing.minimum_order_quantity,
      v_req.agreed_quantity_in_listing_unit,
      v_unreserved,
      v_listing.unit
      USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.set_config('app.allow_inventory_mutation', 'true', true);

  UPDATE public.waste_listings
  SET reserved_quantity = reserved_quantity + v_req.agreed_quantity_in_listing_unit
  WHERE id = v_listing.id;

  PERFORM pg_catalog.set_config('app.allow_inventory_mutation', 'false', true);

  INSERT INTO public.inventory_reservations (
    exchange_request_id,
    listing_id,
    reserved_quantity,
    unit,
    status,
    reserved_by
  )
  VALUES (
    v_req.id,
    v_listing.id,
    v_req.agreed_quantity_in_listing_unit,
    v_listing.unit,
    'active'::public.reservation_status,
    v_user_id
  )
  RETURNING id INTO v_reservation_id;

  UPDATE public.exchange_requests
  SET status = 'accepted'::public.exchange_request_status,
      responded_by = v_user_id,
      responded_at = pg_catalog.now()
  WHERE id = v_req.id;

  RETURN v_reservation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_exchange_request(
  p_request_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_req public.exchange_requests%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT er.*
  INTO v_req
  FROM public.exchange_requests er
  WHERE er.id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exchange request not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_business_member(v_req.producer_business_id) THEN
    RAISE EXCEPTION 'Only producer business members may reject this exchange request'
      USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'pending'::public.exchange_request_status THEN
    RAISE EXCEPTION 'Only pending exchange requests can be rejected (current status: %)', v_req.status
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.exchange_requests
  SET status = 'rejected'::public.exchange_request_status,
      rejection_reason = NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), ''),
      responded_by = v_user_id,
      responded_at = pg_catalog.now()
  WHERE id = v_req.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_exchange_request(
  p_request_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_req public.exchange_requests%ROWTYPE;
  v_res public.inventory_reservations%ROWTYPE;
  v_listing public.waste_listings%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT er.*
  INTO v_req
  FROM public.exchange_requests er
  WHERE er.id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exchange request not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.is_business_member(v_req.buyer_business_id)
    OR public.is_business_member(v_req.producer_business_id)
  ) THEN
    RAISE EXCEPTION 'Only participating business members may cancel this exchange request'
      USING ERRCODE = '42501';
  END IF;

  IF v_req.status NOT IN (
    'pending'::public.exchange_request_status,
    'accepted'::public.exchange_request_status
  ) THEN
    RAISE EXCEPTION 'Exchange request cannot be cancelled from status %', v_req.status
      USING ERRCODE = '22023';
  END IF;

  IF v_req.status = 'accepted'::public.exchange_request_status THEN
    SELECT ir.*
    INTO v_res
    FROM public.inventory_reservations ir
    WHERE ir.exchange_request_id = v_req.id
    FOR UPDATE;

    IF NOT FOUND OR v_res.status <> 'active'::public.reservation_status THEN
      RAISE EXCEPTION 'Active inventory reservation not found for accepted exchange request'
        USING ERRCODE = '22023';
    END IF;

    SELECT wl.*
    INTO v_listing
    FROM public.waste_listings wl
    WHERE wl.id = v_res.listing_id
    FOR UPDATE;

    IF NOT FOUND OR v_listing.reserved_quantity < v_res.reserved_quantity THEN
      RAISE EXCEPTION 'Inventory reservation accounting inconsistency detected on listing %', v_res.listing_id
        USING ERRCODE = '23514';
    END IF;

    PERFORM pg_catalog.set_config('app.allow_inventory_mutation', 'true', true);

    UPDATE public.waste_listings
    SET reserved_quantity = reserved_quantity - v_res.reserved_quantity
    WHERE id = v_listing.id;

    PERFORM pg_catalog.set_config('app.allow_inventory_mutation', 'false', true);

    UPDATE public.inventory_reservations
    SET status = 'released'::public.reservation_status,
        released_at = pg_catalog.now()
    WHERE id = v_res.id;
  END IF;

  UPDATE public.exchange_requests
  SET status = 'cancelled'::public.exchange_request_status,
      cancellation_reason = NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), ''),
      cancelled_by = v_user_id,
      cancelled_at = pg_catalog.now()
  WHERE id = v_req.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_exchange(
  p_request_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_req public.exchange_requests%ROWTYPE;
  v_res public.inventory_reservations%ROWTYPE;
  v_listing public.waste_listings%ROWTYPE;
  v_benchmark public.buyer_exchange_benchmarks%ROWTYPE;
  v_total_material_value numeric(20, 4);
  v_transport_cost numeric(18, 4);
  v_processing_cost numeric(18, 4);
  v_total_procurement_cost numeric(20, 4);
  v_usable_qty numeric;
  v_baseline_total numeric(20, 4);
  v_estimated_savings numeric(20, 4);
  v_exchange_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT er.*
  INTO v_req
  FROM public.exchange_requests er
  WHERE er.id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exchange request not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_business_member(v_req.producer_business_id) THEN
    RAISE EXCEPTION 'Only producer business members may confirm completion of this exchange'
      USING ERRCODE = '42501';
  END IF;

  IF v_req.status <> 'accepted'::public.exchange_request_status THEN
    RAISE EXCEPTION 'Only accepted exchange requests can be completed (current status: %)', v_req.status
      USING ERRCODE = '22023';
  END IF;

  SELECT ir.*
  INTO v_res
  FROM public.inventory_reservations ir
  WHERE ir.exchange_request_id = v_req.id
  FOR UPDATE;

  IF NOT FOUND OR v_res.status <> 'active'::public.reservation_status THEN
    RAISE EXCEPTION 'Active inventory reservation not found for accepted exchange request'
      USING ERRCODE = '22023';
  END IF;

  SELECT wl.*
  INTO v_listing
  FROM public.waste_listings wl
  WHERE wl.id = v_res.listing_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_listing.available_quantity < v_res.reserved_quantity
     OR v_listing.reserved_quantity < v_res.reserved_quantity THEN
    RAISE EXCEPTION 'Insufficient stock or reservation inconsistency on listing %', v_res.listing_id
      USING ERRCODE = '23514';
  END IF;

  -- Single atomic deduction: decrement both on-hand stock and reservation hold once.
  PERFORM pg_catalog.set_config('app.allow_inventory_mutation', 'true', true);

  UPDATE public.waste_listings
  SET available_quantity = available_quantity - v_res.reserved_quantity,
      reserved_quantity = reserved_quantity - v_res.reserved_quantity,
      status = CASE
        WHEN (available_quantity - v_res.reserved_quantity) = 0
             AND status = 'active'::public.listing_status
          THEN 'fulfilled'::public.listing_status
        ELSE status
      END
  WHERE id = v_listing.id;

  PERFORM pg_catalog.set_config('app.allow_inventory_mutation', 'false', true);

  UPDATE public.inventory_reservations
  SET status = 'consumed'::public.reservation_status,
      consumed_at = pg_catalog.now()
  WHERE id = v_res.id;

  UPDATE public.exchange_requests
  SET status = 'completed'::public.exchange_request_status,
      completed_at = pg_catalog.now()
  WHERE id = v_req.id;

  v_total_material_value := pg_catalog.round(
    v_req.agreed_quantity_in_listing_unit * v_req.agreed_price_per_unit,
    4
  );

  INSERT INTO public.exchanges (
    exchange_request_id,
    reservation_id,
    listing_id,
    requirement_id,
    producer_business_id,
    buyer_business_id,
    material_name,
    material_category,
    quantity,
    unit,
    price_per_unit,
    total_material_value,
    currency,
    status,
    completed_by,
    completed_at
  )
  VALUES (
    v_req.id,
    v_res.id,
    v_listing.id,
    v_req.requirement_id,
    v_req.producer_business_id,
    v_req.buyer_business_id,
    v_req.listing_material_name_snapshot,
    v_listing.material_category,
    v_req.agreed_quantity_in_listing_unit,
    v_req.listing_unit_snapshot,
    v_req.agreed_price_per_unit,
    v_total_material_value,
    v_req.currency,
    'completed'::public.exchange_status,
    v_user_id,
    pg_catalog.now()
  )
  RETURNING id INTO v_exchange_id;

  -- Update buyer-private benchmark snapshot if one exists (never returned to producer).
  SELECT beb.*
  INTO v_benchmark
  FROM public.buyer_exchange_benchmarks beb
  WHERE beb.exchange_request_id = v_req.id
  FOR UPDATE;

  IF FOUND THEN
    v_transport_cost := COALESCE(v_benchmark.actual_transport_cost, v_benchmark.estimated_transport_cost, 0);
    v_processing_cost := COALESCE(v_benchmark.actual_processing_cost, v_benchmark.estimated_processing_cost, 0);
    v_total_procurement_cost := v_total_material_value + v_transport_cost + v_processing_cost;

    IF v_benchmark.conventional_baseline_price_per_unit IS NOT NULL THEN
      v_usable_qty := v_req.agreed_quantity_in_listing_unit * COALESCE(v_req.usable_yield_fraction, 1);
      v_baseline_total := pg_catalog.round(
        v_usable_qty * v_benchmark.conventional_baseline_price_per_unit,
        4
      );
      v_estimated_savings := pg_catalog.round(
        v_baseline_total - v_total_procurement_cost,
        4
      );
    END IF;

    UPDATE public.buyer_exchange_benchmarks
    SET exchange_id = v_exchange_id,
        conventional_baseline_total = v_baseline_total,
        estimated_buyer_savings = v_estimated_savings
    WHERE exchange_request_id = v_req.id;
  END IF;

  RETURN v_exchange_id;
END;
$$;

-- Buyer-only helper to record/update private actual costs and recompute estimated savings.
CREATE OR REPLACE FUNCTION public.update_buyer_exchange_benchmark(
  p_exchange_request_id uuid,
  p_conventional_baseline_price_per_unit numeric DEFAULT NULL,
  p_actual_transport_cost numeric DEFAULT NULL,
  p_actual_processing_cost numeric DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := (SELECT auth.uid());
  v_req public.exchange_requests%ROWTYPE;
  v_exch public.exchanges%ROWTYPE;
  v_existing public.buyer_exchange_benchmarks%ROWTYPE;
  v_baseline_price numeric(18, 4);
  v_transport_cost numeric(18, 4);
  v_processing_cost numeric(18, 4);
  v_usable_qty numeric;
  v_baseline_total numeric(20, 4);
  v_estimated_savings numeric(20, 4);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_conventional_baseline_price_per_unit IS NOT NULL AND p_conventional_baseline_price_per_unit < 0 THEN
    RAISE EXCEPTION 'conventional_baseline_price_per_unit cannot be negative' USING ERRCODE = '22023';
  END IF;

  IF p_actual_transport_cost IS NOT NULL AND p_actual_transport_cost < 0 THEN
    RAISE EXCEPTION 'actual_transport_cost cannot be negative' USING ERRCODE = '22023';
  END IF;

  IF p_actual_processing_cost IS NOT NULL AND p_actual_processing_cost < 0 THEN
    RAISE EXCEPTION 'actual_processing_cost cannot be negative' USING ERRCODE = '22023';
  END IF;

  SELECT er.* INTO v_req
  FROM public.exchange_requests er
  WHERE er.id = p_exchange_request_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exchange request not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_business_member(v_req.buyer_business_id) THEN
    RAISE EXCEPTION 'Only buyer business members may access or update buyer procurement benchmarks'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_existing
  FROM public.buyer_exchange_benchmarks beb
  WHERE beb.exchange_request_id = p_exchange_request_id
  FOR UPDATE;

  v_baseline_price := COALESCE(p_conventional_baseline_price_per_unit, v_existing.conventional_baseline_price_per_unit);
  v_transport_cost := COALESCE(p_actual_transport_cost, v_existing.actual_transport_cost, v_existing.estimated_transport_cost, 0);
  v_processing_cost := COALESCE(p_actual_processing_cost, v_existing.actual_processing_cost, v_existing.estimated_processing_cost, 0);

  SELECT * INTO v_exch
  FROM public.exchanges e
  WHERE e.exchange_request_id = p_exchange_request_id;

  IF FOUND AND v_baseline_price IS NOT NULL THEN
    v_usable_qty := v_exch.quantity * COALESCE(v_req.usable_yield_fraction, 1);
    v_baseline_total := pg_catalog.round(v_usable_qty * v_baseline_price, 4);
    v_estimated_savings := pg_catalog.round(
      v_baseline_total - (v_exch.total_material_value + v_transport_cost + v_processing_cost),
      4
    );
  END IF;

  INSERT INTO public.buyer_exchange_benchmarks (
    exchange_request_id,
    exchange_id,
    buyer_business_id,
    currency,
    conventional_baseline_price_per_unit,
    actual_transport_cost,
    actual_processing_cost,
    conventional_baseline_total,
    estimated_buyer_savings
  )
  VALUES (
    p_exchange_request_id,
    v_exch.id,
    v_req.buyer_business_id,
    v_req.currency,
    v_baseline_price,
    p_actual_transport_cost,
    p_actual_processing_cost,
    v_baseline_total,
    v_estimated_savings
  )
  ON CONFLICT (exchange_request_id) DO UPDATE SET
    exchange_id = COALESCE(EXCLUDED.exchange_id, public.buyer_exchange_benchmarks.exchange_id),
    conventional_baseline_price_per_unit = EXCLUDED.conventional_baseline_price_per_unit,
    actual_transport_cost = COALESCE(EXCLUDED.actual_transport_cost, public.buyer_exchange_benchmarks.actual_transport_cost),
    actual_processing_cost = COALESCE(EXCLUDED.actual_processing_cost, public.buyer_exchange_benchmarks.actual_processing_cost),
    conventional_baseline_total = EXCLUDED.conventional_baseline_total,
    estimated_buyer_savings = EXCLUDED.estimated_buyer_savings;
END;
$$;

-- ============================================================================
-- 6. Semantic Search Functions (SECURITY INVOKER — RLS enforced natively!)
--    Deterministic eligibility filters ALWAYS run before cosine similarity ranking.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.match_waste_listings_semantic(
  p_query_embedding extensions.vector(768),
  p_embedding_model text,
  p_required_quantity numeric DEFAULT NULL,
  p_required_unit public.measurement_unit DEFAULT NULL,
  p_max_price_per_unit numeric DEFAULT NULL,
  p_currency text DEFAULT NULL,
  p_limit integer DEFAULT 20
)
RETURNS TABLE (
  listing_id uuid,
  business_id uuid,
  title text,
  material_name text,
  material_category text,
  unit public.measurement_unit,
  available_quantity numeric,
  unreserved_quantity numeric,
  minimum_order_quantity numeric,
  price_per_unit numeric,
  currency text,
  similarity double precision
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    wl.id AS listing_id,
    wl.business_id,
    wl.title,
    wl.material_name,
    wl.material_category,
    wl.unit,
    wl.available_quantity,
    wl.unreserved_quantity,
    wl.minimum_order_quantity,
    wl.price_per_unit,
    wl.currency,
    (1 - (wl.embedding OPERATOR(extensions.<=>) p_query_embedding))::double precision AS similarity
  FROM public.waste_listings wl
  WHERE p_query_embedding IS NOT NULL
    AND wl.status = 'active'::public.listing_status
    AND wl.embedding IS NOT NULL
    AND wl.embedding_model = p_embedding_model
    AND wl.unreserved_quantity >= wl.minimum_order_quantity
    AND (
      p_required_quantity IS NULL
      OR p_required_unit IS NULL
      OR public.is_quantity_eligible(
        p_required_quantity,
        p_required_unit,
        wl.minimum_order_quantity,
        wl.unreserved_quantity,
        wl.unit
      )
    )
    AND (p_max_price_per_unit IS NULL OR wl.price_per_unit <= p_max_price_per_unit)
    AND (p_currency IS NULL OR wl.currency = p_currency)
  ORDER BY wl.embedding OPERATOR(extensions.<=>) p_query_embedding ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100);
$$;

CREATE OR REPLACE FUNCTION public.match_buyer_requirements_semantic(
  p_query_embedding extensions.vector(768),
  p_embedding_model text,
  p_material_category text DEFAULT NULL,
  p_limit integer DEFAULT 20
)
RETURNS TABLE (
  requirement_id uuid,
  business_id uuid,
  title text,
  requested_material text,
  material_category text,
  required_quantity numeric,
  unit public.measurement_unit,
  target_price_per_unit numeric,
  currency text,
  similarity double precision
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    br.id AS requirement_id,
    br.business_id,
    br.title,
    br.requested_material,
    br.material_category,
    br.required_quantity,
    br.unit,
    br.target_price_per_unit,
    br.currency,
    (1 - (br.embedding OPERATOR(extensions.<=>) p_query_embedding))::double precision AS similarity
  FROM public.buyer_requirements br
  WHERE p_query_embedding IS NOT NULL
    AND br.status = 'active'::public.requirement_status
    AND br.embedding IS NOT NULL
    AND br.embedding_model = p_embedding_model
    AND (p_material_category IS NULL OR br.material_category = p_material_category)
  ORDER BY br.embedding OPERATOR(extensions.<=>) p_query_embedding ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100);
$$;

-- ============================================================================
-- 7. Derived Impact Summary View (no double-counting, no mixed units, no invented CO2)
-- ============================================================================

CREATE OR REPLACE VIEW public.impact_summary_by_unit
WITH (security_invoker = true) AS
SELECT
  e.producer_business_id AS business_id,
  'producer'::text AS role,
  e.unit,
  e.currency,
  COUNT(*)::bigint AS completed_exchange_count,
  SUM(e.quantity) AS total_quantity_exchanged,
  SUM(e.total_material_value) AS total_material_value,
  NULL::numeric AS total_estimated_buyer_savings
FROM public.exchanges e
WHERE e.status = 'completed'::public.exchange_status
  AND public.is_business_member(e.producer_business_id)
GROUP BY e.producer_business_id, e.unit, e.currency

UNION ALL

SELECT
  e.buyer_business_id AS business_id,
  'buyer'::text AS role,
  e.unit,
  e.currency,
  COUNT(*)::bigint AS completed_exchange_count,
  SUM(e.quantity) AS total_quantity_exchanged,
  SUM(e.total_material_value) AS total_material_value,
  SUM(beb.estimated_buyer_savings) AS total_estimated_buyer_savings
FROM public.exchanges e
LEFT JOIN public.buyer_exchange_benchmarks beb
  ON beb.exchange_request_id = e.exchange_request_id
WHERE e.status = 'completed'::public.exchange_status
  AND public.is_business_member(e.buyer_business_id)
GROUP BY e.buyer_business_id, e.unit, e.currency;
