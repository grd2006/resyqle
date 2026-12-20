-- Resyqle Optional Demo Addendum — Recycled ABS Plastic Regrind Scenario (SYNTHETIC ONLY)
--
-- WARNING:
--   * Every record below is EXPLICITLY FICTIONAL (`is_synthetic = true`).
--   * Do NOT run automatically against production.
--   * Do NOT run without explicit owner approval.
--   * Contains NO real company identities, NO real emails/phones (uses RFC 2606
--     `.invalid` addresses), NO hardcoded auth passwords, and NO fake embeddings.
--   * Strictly idempotent (fixed UUIDs + ON CONFLICT DO NOTHING).
--   * Safe to combine alongside `supabase/seed.sql` (uses non-overlapping `...03xx`,
--     `...30xx`, `...40xx` UUID ranges).
--
-- Optional Auth Member Binding (run ONLY with your own temporary demo user UUIDs):
--   INSERT INTO public.business_members (business_id, user_id, role)
--   VALUES
--     ('00000000-0000-4000-8000-000000000301', '<DEMO_PRODUCER_USER_UUID>', 'owner'),
--     ('00000000-0000-4000-8000-000000000302', '<DEMO_BUYER_USER_UUID>', 'owner')
--   ON CONFLICT DO NOTHING;

-- ============================================================================
-- 1. Fictional Businesses (Producer & Electronic Enclosure Buyer)
-- ============================================================================

INSERT INTO public.businesses (
  id, name, slug, industry, business_type, description,
  is_producer, is_buyer, city, state_region, country, is_published, is_synthetic
)
VALUES
  (
    '00000000-0000-4000-8000-000000000301',
    'Apex Polymer Trim Works (Synthetic)',
    'apex-polymer-trim-works-synthetic',
    'Plastics & Packaging',
    'Injection Molder',
    'Fictional industrial injection-molding plant generating segregated ABS regrind, copper wiring offcuts, and corrugated packaging board.',
    true, false, 'Pune', 'MH', 'India', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000302',
    'CircuitShell Enclosures (Synthetic)',
    'circuitshell-enclosures-synthetic',
    'Electronics Manufacturing',
    'OEM Manufacturer',
    'Fictional manufacturer of industrial power-supply housings and junction enclosures evaluating secondary ABS polymer feedstocks.',
    false, true, 'Bengaluru', 'KA', 'India', true, true
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.business_private_details (
  business_id, contact_email, raw_materials_used, operational_processes, operational_notes
)
VALUES
  (
    '00000000-0000-4000-8000-000000000301',
    'demo-producer@apex-polymer.invalid',
    ARRAY['virgin ABS pellets', 'insulated copper lead wire', 'corrugated shipping cartons'],
    ARRAY['injection molding', 'sprue and runner granulating', 'harness trimming'],
    'Synthetic demo producer profile for hackathon showcase. Never represents a real company.'
  ),
  (
    '00000000-0000-4000-8000-000000000302',
    'demo-buyer@circuitshell.invalid',
    ARRAY['virgin ABS resin', 'polycarbonate blends', 'masterbatch colorant'],
    ARRAY['enclosure molding', 'ultrasonic assembly', 'incoming polymer QA'],
    'Synthetic demo buyer profile for hackathon showcase. Private conventional benchmark kept confidential.'
  )
ON CONFLICT (business_id) DO NOTHING;

-- ============================================================================
-- 2. Fictional Canonical Material Entry (no fake vector embedding!)
-- ============================================================================

INSERT INTO public.materials (
  id, canonical_name, category, aliases, description, default_dimension, source_type, is_synthetic
)
VALUES
  (
    '00000000-0000-4000-8000-000000001301',
    'Recycled ABS Plastic Regrind',
    'Plastics & Polymers',
    ARRAY['ABS regrind', 'post-industrial ABS', 'ABS sprue regrind'],
    'Granulated post-industrial acrylonitrile butadiene styrene (ABS) from segregated injection-molding runners and rejected housings.',
    'mass', 'curated', true
  )
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 3. Synthetic Waste Listings (INR pricing, varied MOQ/stock & dimensions)
--    NOTE: After inserting, run the app's Smart Matches embedding refresh
--    action (or update listings) so real `gemini-embedding-2` vectors are built.
-- ============================================================================

INSERT INTO public.waste_listings (
  id, business_id, material_id, material_name, material_category, title, description,
  unit, available_quantity, minimum_order_quantity,
  estimated_generation_quantity, generation_frequency,
  price_per_unit, currency, city, state_region, country, status, is_synthetic
)
VALUES
  -- Primary Demo Listing: Eligible for 500 kg usable @ 80% yield = 625 kg gross!
  (
    '00000000-0000-4000-8000-000000003001',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000001301',
    'Recycled ABS Plastic Regrind',
    'Plastics & Polymers',
    'Segregated Black ABS Runner Regrind — 6 mm Sieved',
    'Source: Virgin general-purpose ABS molding runners and clean startup purges. Process: Closed-loop knife granulator with 6 mm screen. Composition: Unfilled black ABS resin, single polymer stream. Condition: Dry, stored in sealed 25 kg woven sacks indoors. Treatments: Sieved and dust-aspirated. Contamination: No PVC, HIPS, or painted parts expected; buyer incoming melt-flow check recommended.',
    'kg', 1200.0000, 100.0000, 450.0000, 'monthly',
    58.0000, 'INR', 'Pune', 'MH', 'India', 'active', true
  ),
  -- Second ABS listing intentionally TOO LOW on stock for 625 kg gross (shows strict MOQ/stock filter!)
  (
    '00000000-0000-4000-8000-000000003002',
    '00000000-0000-4000-8000-000000000301',
    '00000000-0000-4000-8000-000000001301',
    'Recycled ABS Plastic Regrind',
    'Plastics & Polymers',
    'Natural Grey ABS Trial Lot — Small Batch',
    'Source: Unpigmented ABS test shots. Process: Granulated post-industrial scrap. Composition: Natural grey ABS. Condition: Dry boxed lot. Treatments: None. Contamination: Low; segregated from colored runs.',
    'kg', 550.0000, 100.0000, 1000.0000, 'monthly',
    54.0000, 'INR', 'Pune', 'MH', 'India', 'active', true
  ),
  -- Copper wire offcuts (cross-industry demo listing)
  (
    '00000000-0000-4000-8000-000000003003',
    '00000000-0000-4000-8000-000000000301',
    NULL,
    'Copper Wire Offcuts',
    'Metals & Alloys',
    'Stripped Bright Copper Harness Trim Scrap',
    'Source: Internal wiring harness offcuts. Process: Automated strip and trim. Composition: Bare stranded copper conductors. Condition: Clean, dry, coiled in drums. Treatments: Insulation mechanically stripped. Contamination: Minimal; verify grade before remelt.',
    'kg', 320.0000, 50.0000, 80.0000, 'monthly',
    680.0000, 'INR', 'Pune', 'MH', 'India', 'active', true
  ),
  -- Corrugated cardboard offcuts (unit in tonnes for cross-unit comparison demo)
  (
    '00000000-0000-4000-8000-000000003004',
    '00000000-0000-4000-8000-000000000301',
    NULL,
    'Corrugated Cardboard Offcuts',
    'Paper & Packaging',
    'Baled Unwaxed Kraft Corrugated Trim',
    'Source: Incoming raw-material shipping cartons. Process: Manual breakdown and vertical baling. Composition: Unwaxed single- and double-wall kraft board. Condition: Dry, strapped bales. Treatments: None. Contamination: Tape removed where practical; minor label adhesive possible.',
    't', 4.5000, 0.5000, 1.5000, 'monthly',
    11500.0000, 'INR', 'Pune', 'MH', 'India', 'active', true
  )
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 4. Synthetic Buyer Requirement (Electronic Enclosures — INR pricing)
-- ============================================================================

INSERT INTO public.buyer_requirements (
  id, business_id, material_id, requested_material, material_category, title, description,
  intended_application, acceptable_alternatives,
  required_quantity, unit, target_price_per_unit, max_total_budget, currency,
  city, state_region, country, status, is_synthetic
)
VALUES
  (
    '00000000-0000-4000-8000-000000004001',
    '00000000-0000-4000-8000-000000000302',
    '00000000-0000-4000-8000-000000001301',
    'Recycled ABS Plastic Regrind',
    'Plastics & Polymers',
    'Secondary ABS Regrind for Non-Cosmetic Junction Enclosures',
    'Seeking dry, single-polymer post-industrial ABS regrind (6–8 mm granule size) suitable for blending with virgin resin in internal electronics mounting housings. No flame-retardant PVC contamination.',
    'Injection molding of non-cosmetic internal industrial electronic enclosures and mounting brackets',
    'Segregated black or grey post-industrial ABS regrind, or clean PC/ABS regrind subject to melt-flow testing',
    500.0000, 'kg', 70.0000, 48000.0000, 'INR',
    'Bengaluru', 'KA', 'India', 'active', true
  )
ON CONFLICT (id) DO NOTHING;
