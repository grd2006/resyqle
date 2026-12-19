-- Resyqle Migration 003: Material Knowledge Foundation
-- Distinguishes curated records from AI-generated or user-submitted entries.
-- Embedding dimension is fixed to 768 (matching configured gemini-embedding-2).

CREATE TABLE IF NOT EXISTS public.materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canonical_name text NOT NULL UNIQUE CHECK (char_length(btrim(canonical_name)) >= 2),
  category text NOT NULL CHECK (char_length(btrim(category)) >= 2),
  aliases text[] NOT NULL DEFAULT '{}',
  description text,
  typical_dimension public.measurement_dimension,
  source_type public.material_source_type NOT NULL DEFAULT 'curated',
  is_synthetic boolean NOT NULL DEFAULT false,
  embedding extensions.vector(768),
  embedding_model text,
  embedding_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT materials_embedding_metadata_check CHECK (
    (embedding IS NULL AND embedding_model IS NULL AND embedding_updated_at IS NULL)
    OR (embedding IS NOT NULL AND embedding_model IS NOT NULL AND embedding_updated_at IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.material_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id uuid NOT NULL REFERENCES public.materials (id) ON DELETE CASCADE,
  application_name text NOT NULL CHECK (char_length(btrim(application_name)) >= 2),
  target_industry text,
  description text,
  limitations text,
  source_type public.material_source_type NOT NULL DEFAULT 'curated',
  is_hypothetical boolean NOT NULL DEFAULT true,
  is_synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT material_applications_unique UNIQUE (material_id, application_name)
);

CREATE TABLE IF NOT EXISTS public.material_substitutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_material_id uuid NOT NULL REFERENCES public.materials (id) ON DELETE CASCADE,
  substitute_material_id uuid NOT NULL REFERENCES public.materials (id) ON DELETE CASCADE,
  intended_application text,
  benefits text,
  limitations text,
  processing_requirements text,
  trade_offs text,
  source_type public.material_source_type NOT NULL DEFAULT 'curated',
  is_synthetic boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT material_substitutions_distinct CHECK (original_material_id <> substitute_material_id)
);

-- Uniqueness handling NULL intended_application cleanly across PostgreSQL versions.
CREATE UNIQUE INDEX IF NOT EXISTS material_substitutions_unique_pair_app_idx
  ON public.material_substitutions (
    original_material_id,
    substitute_material_id,
    COALESCE(lower(btrim(intended_application)), '')
  );

CREATE TRIGGER set_materials_updated_at
  BEFORE UPDATE ON public.materials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_material_applications_updated_at
  BEFORE UPDATE ON public.material_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER set_material_substitutions_updated_at
  BEFORE UPDATE ON public.material_substitutions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
