-- Resyqle Migration 001: Extensions and Shared Database Types
-- Idempotent where safe. No destructive operations.

CREATE SCHEMA IF NOT EXISTS extensions;

-- Enable pgvector in the dedicated extensions schema.
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

-- Ensure pgcrypto is available if needed by auth/uuid utilities.
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Shared updated_at trigger function (safe search_path).
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

-- Shared domain enums.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'business_role'
  ) THEN
    CREATE TYPE public.business_role AS ENUM ('owner', 'admin', 'member');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'measurement_dimension'
  ) THEN
    CREATE TYPE public.measurement_dimension AS ENUM ('mass', 'volume', 'count');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'measurement_unit'
  ) THEN
    CREATE TYPE public.measurement_unit AS ENUM ('g', 'kg', 't', 'ml', 'l', 'm3', 'unit');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'generation_frequency'
  ) THEN
    CREATE TYPE public.generation_frequency AS ENUM (
      'daily',
      'weekly',
      'monthly',
      'quarterly',
      'annually',
      'batch',
      'one_time'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'listing_status'
  ) THEN
    CREATE TYPE public.listing_status AS ENUM (
      'draft',
      'active',
      'paused',
      'fulfilled',
      'archived'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'requirement_status'
  ) THEN
    CREATE TYPE public.requirement_status AS ENUM (
      'draft',
      'active',
      'paused',
      'fulfilled',
      'closed',
      'archived'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'material_source_type'
  ) THEN
    CREATE TYPE public.material_source_type AS ENUM (
      'curated',
      'ai_generated',
      'user_submitted'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'recommendation_type'
  ) THEN
    CREATE TYPE public.recommendation_type AS ENUM (
      'waste_discovery',
      'resource_discovery',
      'material_substitution',
      'intelligent_matching'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'recommendation_status'
  ) THEN
    CREATE TYPE public.recommendation_status AS ENUM (
      'pending',
      'confirmed',
      'dismissed',
      'converted'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'match_source'
  ) THEN
    CREATE TYPE public.match_source AS ENUM (
      'deterministic',
      'semantic',
      'hybrid'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'match_status'
  ) THEN
    CREATE TYPE public.match_status AS ENUM (
      'suggested',
      'viewed',
      'shortlisted',
      'dismissed',
      'requested'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'exchange_request_status'
  ) THEN
    CREATE TYPE public.exchange_request_status AS ENUM (
      'pending',
      'accepted',
      'rejected',
      'cancelled',
      'completed'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'reservation_status'
  ) THEN
    CREATE TYPE public.reservation_status AS ENUM (
      'active',
      'released',
      'consumed'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'exchange_status'
  ) THEN
    CREATE TYPE public.exchange_status AS ENUM (
      'completed'
    );
  END IF;
END
$$;
