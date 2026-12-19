-- Resyqle Migration 005: AI Discovery Recommendations & Sparse Matches
-- AI recommendations are private to the owning business and advisory only.
-- Confirmed discoveries require explicit user action to convert into active listings/requirements.
-- `matches` is sparse (do not materialize Cartesian products of all listing/requirement pairs).

CREATE TABLE IF NOT EXISTS public.discovery_recommendations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses (id) ON DELETE CASCADE,
  recommendation_type public.recommendation_type NOT NULL,
  source_listing_id uuid REFERENCES public.waste_listings (id) ON DELETE SET NULL,
  source_requirement_id uuid REFERENCES public.buyer_requirements (id) ON DELETE SET NULL,
  source_material_id uuid REFERENCES public.materials (id) ON DELETE SET NULL,
  payload jsonb NOT NULL,
  is_hypothetical boolean NOT NULL DEFAULT true,
  status public.recommendation_status NOT NULL DEFAULT 'pending',
  converted_listing_id uuid REFERENCES public.waste_listings (id) ON DELETE SET NULL,
  converted_requirement_id uuid REFERENCES public.buyer_requirements (id) ON DELETE SET NULL,
  model_id text,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  confirmed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.waste_listings (id) ON DELETE CASCADE,
  requirement_id uuid NOT NULL REFERENCES public.buyer_requirements (id) ON DELETE CASCADE,
  substitute_material_id uuid REFERENCES public.materials (id) ON DELETE SET NULL,
  match_source public.match_source NOT NULL DEFAULT 'deterministic',
  status public.match_status NOT NULL DEFAULT 'suggested',
  quantity_eligible boolean NOT NULL,
  normalized_required_quantity numeric(18, 4) CHECK (normalized_required_quantity IS NULL OR normalized_required_quantity > 0),
  normalized_unit public.measurement_unit,
  semantic_similarity numeric(6, 5) CHECK (semantic_similarity IS NULL OR (semantic_similarity >= -1 AND semantic_similarity <= 1)),
  embedding_model text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT matches_unique_listing_requirement UNIQUE (listing_id, requirement_id)
);

CREATE TRIGGER set_discovery_recommendations_updated_at
  BEFORE UPDATE ON public.discovery_recommendations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_matches_updated_at
  BEFORE UPDATE ON public.matches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
