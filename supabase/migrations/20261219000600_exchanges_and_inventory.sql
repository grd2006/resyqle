-- Resyqle Migration 006: Exchange Lifecycle & Inventory Reservations
-- Preserves immutable snapshots of agreed terms so subsequent listing edits
-- never silently alter accepted or completed exchanges.
-- ON DELETE RESTRICT protects historical transaction records from accidental deletion.

CREATE TABLE IF NOT EXISTS public.exchange_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.waste_listings (id) ON DELETE RESTRICT,
  requirement_id uuid REFERENCES public.buyer_requirements (id) ON DELETE SET NULL,
  producer_business_id uuid NOT NULL REFERENCES public.businesses (id) ON DELETE RESTRICT,
  buyer_business_id uuid NOT NULL REFERENCES public.businesses (id) ON DELETE RESTRICT,
  requested_quantity numeric(18, 4) NOT NULL CHECK (requested_quantity > 0),
  requested_unit public.measurement_unit NOT NULL,
  listing_material_name_snapshot text NOT NULL,
  listing_unit_snapshot public.measurement_unit NOT NULL,
  agreed_quantity_in_listing_unit numeric(18, 4) NOT NULL CHECK (agreed_quantity_in_listing_unit > 0),
  agreed_price_per_unit numeric(18, 4) NOT NULL CHECK (agreed_price_per_unit >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  usable_yield_fraction numeric(7, 6) CHECK (usable_yield_fraction IS NULL OR (usable_yield_fraction > 0 AND usable_yield_fraction <= 1)),
  message text,
  rejection_reason text,
  cancellation_reason text,
  status public.exchange_request_status NOT NULL DEFAULT 'pending',
  requested_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  responded_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  responded_at timestamptz,
  cancelled_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  cancelled_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exchange_requests_distinct_businesses CHECK (producer_business_id <> buyer_business_id)
);

CREATE TABLE IF NOT EXISTS public.inventory_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exchange_request_id uuid NOT NULL UNIQUE REFERENCES public.exchange_requests (id) ON DELETE RESTRICT,
  listing_id uuid NOT NULL REFERENCES public.waste_listings (id) ON DELETE RESTRICT,
  reserved_quantity numeric(18, 4) NOT NULL CHECK (reserved_quantity > 0),
  unit public.measurement_unit NOT NULL,
  status public.reservation_status NOT NULL DEFAULT 'active',
  reserved_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  released_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inventory_reservations_status_timestamps CHECK (
    (status = 'active' AND released_at IS NULL AND consumed_at IS NULL)
    OR (status = 'released' AND released_at IS NOT NULL AND consumed_at IS NULL)
    OR (status = 'consumed' AND consumed_at IS NOT NULL AND released_at IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.exchanges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exchange_request_id uuid NOT NULL UNIQUE REFERENCES public.exchange_requests (id) ON DELETE RESTRICT,
  reservation_id uuid NOT NULL UNIQUE REFERENCES public.inventory_reservations (id) ON DELETE RESTRICT,
  listing_id uuid NOT NULL REFERENCES public.waste_listings (id) ON DELETE RESTRICT,
  requirement_id uuid REFERENCES public.buyer_requirements (id) ON DELETE SET NULL,
  producer_business_id uuid NOT NULL REFERENCES public.businesses (id) ON DELETE RESTRICT,
  buyer_business_id uuid NOT NULL REFERENCES public.businesses (id) ON DELETE RESTRICT,
  material_name text NOT NULL,
  material_category text NOT NULL,
  quantity numeric(18, 4) NOT NULL CHECK (quantity > 0),
  unit public.measurement_unit NOT NULL,
  price_per_unit numeric(18, 4) NOT NULL CHECK (price_per_unit >= 0),
  total_material_value numeric(20, 4) NOT NULL CHECK (total_material_value >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  status public.exchange_status NOT NULL DEFAULT 'completed',
  completed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT exchanges_distinct_businesses CHECK (producer_business_id <> buyer_business_id)
);

-- Buyer-private procurement benchmarks and estimated buyer savings.
-- Isolated from shared exchange tables so producer businesses can NEVER read
-- a buyer's baseline price, transport/processing costs, or savings via direct
-- queries, views, or RPC responses.
CREATE TABLE IF NOT EXISTS public.buyer_exchange_benchmarks (
  exchange_request_id uuid PRIMARY KEY REFERENCES public.exchange_requests (id) ON DELETE RESTRICT,
  exchange_id uuid UNIQUE REFERENCES public.exchanges (id) ON DELETE RESTRICT,
  buyer_business_id uuid NOT NULL REFERENCES public.businesses (id) ON DELETE RESTRICT,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  conventional_baseline_price_per_unit numeric(18, 4) CHECK (conventional_baseline_price_per_unit IS NULL OR conventional_baseline_price_per_unit >= 0),
  estimated_transport_cost numeric(18, 4) CHECK (estimated_transport_cost IS NULL OR estimated_transport_cost >= 0),
  estimated_processing_cost numeric(18, 4) CHECK (estimated_processing_cost IS NULL OR estimated_processing_cost >= 0),
  actual_transport_cost numeric(18, 4) CHECK (actual_transport_cost IS NULL OR actual_transport_cost >= 0),
  actual_processing_cost numeric(18, 4) CHECK (actual_processing_cost IS NULL OR actual_processing_cost >= 0),
  conventional_baseline_total numeric(20, 4) CHECK (conventional_baseline_total IS NULL OR conventional_baseline_total >= 0),
  estimated_buyer_savings numeric(20, 4),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER set_exchange_requests_updated_at
  BEFORE UPDATE ON public.exchange_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_inventory_reservations_updated_at
  BEFORE UPDATE ON public.inventory_reservations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_exchanges_updated_at
  BEFORE UPDATE ON public.exchanges
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_buyer_exchange_benchmarks_updated_at
  BEFORE UPDATE ON public.buyer_exchange_benchmarks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
