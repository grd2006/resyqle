-- Resyqle Migration 004: Two-Way Marketplace Entities
-- Inventory accounting strategy (single coherent model):
--   available_quantity  = total physical stock currently on hand (incl. reserved holds)
--   reserved_quantity   = sum of active inventory_reservations in listing unit
--   unreserved_quantity = GENERATED (available_quantity - reserved_quantity)
--   estimated_generation_quantity is strictly informational and NEVER added to available_quantity.
--   All quantity fields in a listing share the single `unit` column.
--   A listing with available_quantity < minimum_order_quantity may remain recorded,
--   but deterministic eligibility excludes it from fulfillable matches and acceptances.

CREATE TABLE IF NOT EXISTS public.waste_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses (id) ON DELETE RESTRICT,
  material_id uuid REFERENCES public.materials (id) ON DELETE SET NULL,
  material_name text NOT NULL CHECK (char_length(btrim(material_name)) >= 2),
  material_category text NOT NULL CHECK (char_length(btrim(material_category)) >= 2),
  title text NOT NULL CHECK (char_length(btrim(title)) >= 3),
  description text NOT NULL CHECK (char_length(btrim(description)) >= 10),
  unit public.measurement_unit NOT NULL,
  available_quantity numeric(18, 4) NOT NULL CHECK (available_quantity >= 0),
  reserved_quantity numeric(18, 4) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  unreserved_quantity numeric(18, 4) GENERATED ALWAYS AS (available_quantity - reserved_quantity) STORED,
  minimum_order_quantity numeric(18, 4) NOT NULL CHECK (minimum_order_quantity > 0),
  estimated_generation_quantity numeric(18, 4) CHECK (estimated_generation_quantity IS NULL OR estimated_generation_quantity >= 0),
  generation_frequency public.generation_frequency,
  price_per_unit numeric(18, 4) NOT NULL CHECK (price_per_unit >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  city text,
  state_region text,
  country text NOT NULL CHECK (char_length(btrim(country)) >= 2),
  latitude numeric(9, 6) CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  longitude numeric(9, 6) CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  status public.listing_status NOT NULL DEFAULT 'draft',
  is_synthetic boolean NOT NULL DEFAULT false,
  embedding extensions.vector(768),
  embedding_model text,
  embedding_updated_at timestamptz,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT waste_listings_reserved_lte_available CHECK (reserved_quantity <= available_quantity),
  CONSTRAINT waste_listings_embedding_metadata_check CHECK (
    (embedding IS NULL AND embedding_model IS NULL AND embedding_updated_at IS NULL)
    OR (embedding IS NOT NULL AND embedding_model IS NOT NULL AND embedding_updated_at IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.buyer_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses (id) ON DELETE RESTRICT,
  material_id uuid REFERENCES public.materials (id) ON DELETE SET NULL,
  title text NOT NULL CHECK (char_length(btrim(title)) >= 3),
  requested_material text NOT NULL CHECK (char_length(btrim(requested_material)) >= 2),
  material_category text,
  intended_application text NOT NULL CHECK (char_length(btrim(intended_application)) >= 2),
  description text NOT NULL CHECK (char_length(btrim(description)) >= 10),
  required_quantity numeric(18, 4) NOT NULL CHECK (required_quantity > 0),
  unit public.measurement_unit NOT NULL,
  target_price_per_unit numeric(18, 4) CHECK (target_price_per_unit IS NULL OR target_price_per_unit >= 0),
  max_total_budget numeric(18, 4) CHECK (max_total_budget IS NULL OR max_total_budget >= 0),
  conventional_baseline_price_per_unit numeric(18, 4) CHECK (conventional_baseline_price_per_unit IS NULL OR conventional_baseline_price_per_unit >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
  acceptable_alternatives text[] NOT NULL DEFAULT '{}',
  city text,
  state_region text,
  country text NOT NULL CHECK (char_length(btrim(country)) >= 2),
  max_distance_km numeric(10, 2) CHECK (max_distance_km IS NULL OR max_distance_km > 0),
  status public.requirement_status NOT NULL DEFAULT 'draft',
  is_synthetic boolean NOT NULL DEFAULT false,
  embedding extensions.vector(768),
  embedding_model text,
  embedding_updated_at timestamptz,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT buyer_requirements_embedding_metadata_check CHECK (
    (embedding IS NULL AND embedding_model IS NULL AND embedding_updated_at IS NULL)
    OR (embedding IS NOT NULL AND embedding_model IS NOT NULL AND embedding_updated_at IS NOT NULL)
  )
);

CREATE TRIGGER set_waste_listings_updated_at
  BEFORE UPDATE ON public.waste_listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_buyer_requirements_updated_at
  BEFORE UPDATE ON public.buyer_requirements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
