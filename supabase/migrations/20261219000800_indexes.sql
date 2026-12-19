-- Resyqle Migration 008: Indexes (B-tree, Partial & pgvector HNSW)
-- Avoids redundant indexes on columns already backed by PK or UNIQUE constraints.

-- Business membership & discovery
CREATE INDEX IF NOT EXISTS business_members_user_id_idx
  ON public.business_members (user_id);

CREATE INDEX IF NOT EXISTS businesses_published_idx
  ON public.businesses (is_published, is_producer, is_buyer)
  WHERE is_published = true;

-- Material knowledge
CREATE INDEX IF NOT EXISTS materials_category_idx
  ON public.materials (category);

CREATE INDEX IF NOT EXISTS material_applications_material_id_idx
  ON public.material_applications (material_id);

CREATE INDEX IF NOT EXISTS material_substitutions_substitute_id_idx
  ON public.material_substitutions (substitute_material_id);

-- Marketplace: waste_listings
CREATE INDEX IF NOT EXISTS waste_listings_business_id_idx
  ON public.waste_listings (business_id);

CREATE INDEX IF NOT EXISTS waste_listings_material_id_idx
  ON public.waste_listings (material_id)
  WHERE material_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS waste_listings_status_category_idx
  ON public.waste_listings (status, material_category);

CREATE INDEX IF NOT EXISTS waste_listings_active_browse_idx
  ON public.waste_listings (material_category, unit, price_per_unit)
  WHERE status = 'active';

-- Marketplace: buyer_requirements
CREATE INDEX IF NOT EXISTS buyer_requirements_business_id_idx
  ON public.buyer_requirements (business_id);

CREATE INDEX IF NOT EXISTS buyer_requirements_material_id_idx
  ON public.buyer_requirements (material_id)
  WHERE material_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS buyer_requirements_status_category_idx
  ON public.buyer_requirements (status, material_category);

CREATE INDEX IF NOT EXISTS buyer_requirements_active_browse_idx
  ON public.buyer_requirements (material_category, unit)
  WHERE status = 'active';

-- AI recommendations & sparse matches
CREATE INDEX IF NOT EXISTS discovery_recommendations_business_status_idx
  ON public.discovery_recommendations (business_id, recommendation_type, status);

CREATE INDEX IF NOT EXISTS matches_requirement_status_idx
  ON public.matches (requirement_id, status, quantity_eligible);

CREATE INDEX IF NOT EXISTS matches_listing_status_idx
  ON public.matches (listing_id, status, quantity_eligible);

-- Exchanges & inventory reservations
CREATE INDEX IF NOT EXISTS exchange_requests_listing_id_idx
  ON public.exchange_requests (listing_id);

CREATE INDEX IF NOT EXISTS exchange_requests_producer_status_idx
  ON public.exchange_requests (producer_business_id, status);

CREATE INDEX IF NOT EXISTS exchange_requests_buyer_status_idx
  ON public.exchange_requests (buyer_business_id, status);

CREATE INDEX IF NOT EXISTS inventory_reservations_active_listing_idx
  ON public.inventory_reservations (listing_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS exchanges_producer_completed_idx
  ON public.exchanges (producer_business_id, completed_at DESC);

CREATE INDEX IF NOT EXISTS exchanges_buyer_completed_idx
  ON public.exchanges (buyer_business_id, completed_at DESC);

CREATE INDEX IF NOT EXISTS exchanges_listing_id_idx
  ON public.exchanges (listing_id);

CREATE INDEX IF NOT EXISTS buyer_exchange_benchmarks_buyer_idx
  ON public.buyer_exchange_benchmarks (buyer_business_id);

-- pgvector HNSW cosine similarity indexes (partial on non-null embeddings)
CREATE INDEX IF NOT EXISTS materials_embedding_hnsw_idx
  ON public.materials
  USING hnsw (embedding extensions.vector_cosine_ops)
  WHERE embedding IS NOT NULL;

CREATE INDEX IF NOT EXISTS waste_listings_embedding_hnsw_idx
  ON public.waste_listings
  USING hnsw (embedding extensions.vector_cosine_ops)
  WHERE embedding IS NOT NULL;

CREATE INDEX IF NOT EXISTS buyer_requirements_embedding_hnsw_idx
  ON public.buyer_requirements
  USING hnsw (embedding extensions.vector_cosine_ops)
  WHERE embedding IS NOT NULL;
