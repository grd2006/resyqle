-- Resyqle Development Seed Data (SYNTHETIC / FICTIONAL ONLY)
--
-- WARNING:
--   * Every business, listing, requirement, and material record below is
--     EXPLICITLY FICTIONAL (`is_synthetic = true`).
--   * Do NOT run automatically against a production environment.
--   * Contains NO real company identities, NO real contact data, NO hardcoded
--     auth accounts/passwords, and NO fake/random vector embeddings.
--   * Safe to re-run (idempotent via fixed UUIDs and ON CONFLICT DO NOTHING).
--
-- Development auth binding (optional):
--   To test RLS and exchange flows as synthetic business members in a dev
--   environment, create two test users via Supabase Auth Dashboard/API and run:
--     INSERT INTO public.business_members (business_id, user_id, role)
--     VALUES ('00000000-0000-4000-8000-000000000101', '<PRODUCER_USER_UUID>', 'owner'),
--            ('00000000-0000-4000-8000-000000000201', '<BUYER_USER_UUID>', 'owner');

-- ============================================================================
-- 1. Fictional Businesses (no private contact emails/phones leaked)
-- ============================================================================

INSERT INTO public.businesses (
  id, name, slug, industry, business_type, description,
  is_producer, is_buyer, city, state_region, country, is_published, is_synthetic
)
VALUES
  (
    '00000000-0000-4000-8000-000000000101',
    'Northwood Joinery Works (Synthetic)',
    'northwood-joinery-works-synthetic',
    'Furniture Manufacturing',
    'Manufacturer',
    'Fictional hardwood and plywood furniture manufacturer generating untreated sawdust and wood offcuts.',
    true, false, 'Portland', 'OR', 'USA', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'Loombridge Apparel Mill (Synthetic)',
    'loombridge-apparel-mill-synthetic',
    'Textiles & Apparel',
    'Manufacturer',
    'Fictional cotton and poly-cotton garment cut-and-sew facility generating clean fabric selvedges and offcuts.',
    true, false, 'Coimbatore', 'TN', 'India', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    'Ironcrest Sheet Fabrication (Synthetic)',
    'ironcrest-sheet-fabrication-synthetic',
    'Metal Fabrication',
    'Fabricator',
    'Fictional CNC laser-cutting and sheet-metal workshop generating mild steel and aluminum punch scrap.',
    true, false, 'Pune', 'MH', 'India', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000104',
    'Polyform Molding Co (Synthetic)',
    'polyform-molding-co-synthetic',
    'Plastics & Packaging',
    'Injection Molder',
    'Fictional industrial polymer molder producing sorted HDPE runners and clean purge chunks.',
    true, true, 'Austin', 'TX', 'USA', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000105',
    'Valleygrain Processing (Synthetic)',
    'valleygrain-processing-synthetic',
    'Food & Agriculture',
    'Processor',
    'Fictional agricultural milling facility generating dry rice husk and packaging board residues.',
    true, false, 'Fresno', 'CA', 'USA', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000201',
    'HearthPress Biomass Pellets (Synthetic)',
    'hearthpress-biomass-pellets-synthetic',
    'Bioenergy & Fuels',
    'Processor',
    'Fictional industrial pellet producer sourcing dry woody and agricultural residues.',
    false, true, 'Eugene', 'OR', 'USA', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000202',
    'FiberCycle Nonwovens (Synthetic)',
    'fibercycle-nonwovens-synthetic',
    'Technical Textiles',
    'Manufacturer',
    'Fictional acoustic insulation and industrial wiper manufacturer sourcing shredded cotton offcuts.',
    false, true, 'Chennai', 'TN', 'India', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000203',
    'FoundryLoop Remelt (Synthetic)',
    'foundryloop-remelt-synthetic',
    'Metallurgy & Recycling',
    'Smelter / Recycler',
    'Fictional secondary metal processor sourcing sorted mild steel and aluminum scrap.',
    false, true, 'Mumbai', 'MH', 'India', true, true
  ),
  (
    '00000000-0000-4000-8000-000000000204',
    'BoxWright Molded Pulp (Synthetic)',
    'boxwright-molded-pulp-synthetic',
    'Sustainable Packaging',
    'Manufacturer',
    'Fictional protective packaging producer sourcing baled corrugated cardboard and dry plant fiber.',
    false, true, 'Sacramento', 'CA', 'USA', true, true
  )
ON CONFLICT (id) DO NOTHING;

-- Minimal private operational rows (using reserved RFC 2606 .invalid domain)
INSERT INTO public.business_private_details (
  business_id, contact_email, raw_materials_used, operational_processes, operational_notes
)
VALUES
  (
    '00000000-0000-4000-8000-000000000101',
    'ops-synthetic@northwood.invalid',
    ARRAY['kiln-dried oak lumber', 'birch plywood', 'water-based adhesive'],
    ARRAY['CNC routing', 'table sawing', 'drum sanding'],
    'Synthetic development profile for testing private business separation.'
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'ops-synthetic@loombridge.invalid',
    ARRAY['100% cotton woven rolls', 'poly-cotton knit'],
    ARRAY['automated fabric spreading', 'die cutting', 'garment stitching'],
    'Synthetic development profile for testing private business separation.'
  ),
  (
    '00000000-0000-4000-8000-000000000201',
    'procurement-synthetic@hearthpress.invalid',
    ARRAY['wood flour', 'dry biomass residues'],
    ARRAY['hammer milling', 'pellet extrusion', 'cooling and bagging'],
    'Synthetic buyer profile for testing matching and procurement flows.'
  )
ON CONFLICT (business_id) DO NOTHING;

-- ============================================================================
-- 2. Canonical Materials, Potential Applications & Substitutions (Curated/Synthetic)
-- ============================================================================

INSERT INTO public.materials (
  id, canonical_name, category, aliases, description, typical_dimension, source_type, is_synthetic
)
VALUES
  (
    '00000000-0000-4000-8000-000000001001',
    'Untreated Hardwood Sawdust',
    'Wood & Biomass',
    ARRAY['wood dust', 'sawmill fines', 'oak sanding dust'],
    'Fine particulate wood residue generated from sawing and sanding untreated hardwood timber.',
    'mass', 'curated', true
  ),
  (
    '00000000-0000-4000-8000-000000001002',
    'Cotton Textile Offcuts',
    'Textiles & Fibers',
    ARRAY['cotton clips', 'garment cutting waste', 'selvedge strips'],
    'Pre-consumer woven or knitted cotton fabric remnants from apparel cutting tables.',
    'mass', 'curated', true
  ),
  (
    '00000000-0000-4000-8000-000000001003',
    'Mild Steel Sheet Scrap',
    'Metals',
    ARRAY['carbon steel punchings', 'cold-rolled steel offcuts'],
    'Unalloyed carbon steel skeletons and punch-outs from sheet metal fabrication.',
    'mass', 'curated', true
  ),
  (
    '00000000-0000-4000-8000-000000001004',
    'HDPE Regrind & Runners',
    'Plastics & Polymers',
    ARRAY['high-density polyethylene scrap', 'HDPE purge chunks'],
    'Clean pre-consumer high-density polyethylene sprues, runners, and shredded rejects.',
    'mass', 'curated', true
  ),
  (
    '00000000-0000-4000-8000-000000001005',
    'Old Corrugated Cardboard (OCC)',
    'Paper & Packaging',
    ARRAY['baled cardboard', 'kraft carton scrap'],
    'Flattened or baled corrugated shipping cartons suitable for repulping.',
    'mass', 'curated', true
  ),
  (
    '00000000-0000-4000-8000-000000001006',
    'Rice Husk',
    'Agricultural Residues',
    ARRAY['paddy hull', 'rice hull'],
    'Dry fibrous outer hull separated from rice grain during milling.',
    'mass', 'curated', true
  ),
  (
    '00000000-0000-4000-8000-000000001007',
    'Reclaimed Wood Pallets',
    'Wood & Biomass',
    ARRAY['used shipping pallets', 'timber skids'],
    'Reusable or repairable standard timber shipping pallets.',
    'count', 'curated', true
  ),
  (
    '00000000-0000-4000-8000-000000001008',
    'Used Industrial Coolant',
    'Industrial Fluids',
    ARRAY['spent cutting fluid', 'machining emulsion'],
    'Water-based or oil-based machining coolant requiring specialist handling before reuse.',
    'volume', 'curated', true
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.material_applications (
  id, material_id, application_name, target_industry, description, limitations, source_type, is_hypothetical, is_synthetic
)
VALUES
  (
    '00000000-0000-4000-8000-000000001101',
    '00000000-0000-4000-8000-000000001001',
    'Biomass Fuel Pellets & Briquettes',
    'Bioenergy & Heating',
    'Densification of dry untreated sawdust into heating pellets or industrial boiler fuel.',
    'Requires low moisture content and absence of glues, varnishes, or laminate coatings.',
    'curated', true, true
  ),
  (
    '00000000-0000-4000-8000-000000001102',
    '00000000-0000-4000-8000-000000001002',
    'Acoustic Nonwoven Insulation Felt',
    'Automotive & Construction',
    'Mechanical fiber opening and needle-punching into sound-absorbing mats.',
    'Synthetic fiber contamination and heavy dyes may restrict certain grades.',
    'curated', true, true
  ),
  (
    '00000000-0000-4000-8000-000000001103',
    '00000000-0000-4000-8000-000000001006',
    'Supplementary Biomass & Insulation Filler',
    'Bioenergy & Building Materials',
    'Dry fibrous hull used in briquetting, particleboard experiments, or ash-derived silica applications.',
    'High silica content increases abrasive wear on pelletizing dies.',
    'curated', true, true
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.material_substitutions (
  id, original_material_id, substitute_material_id, intended_application,
  benefits, limitations, processing_requirements, trade_offs, source_type, is_synthetic
)
VALUES
  (
    '00000000-0000-4000-8000-000000001201',
    '00000000-0000-4000-8000-000000001001',
    '00000000-0000-4000-8000-000000001006',
    'Industrial Biomass Fuel Briquettes',
    'Potentially lower feedstock cost in rice-milling regions and dry storage characteristics.',
    'Higher ash residue and silica abrasion compared with untreated hardwood sawdust.',
    'Adjust briquetting press compression ratio and monitor die wear; consider blending ratios.',
    'Lower raw material cost traded against higher maintenance frequency and ash handling.',
    'curated', true
  )
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 3. Waste Listings (compatible/incompatible units, active/draft/paused, low stock)
--    NOTE: estimated_generation_quantity is informational ONLY (never available stock).
-- ============================================================================

INSERT INTO public.waste_listings (
  id, business_id, material_id, material_name, material_category, title, description,
  unit, available_quantity, minimum_order_quantity,
  estimated_generation_quantity, generation_frequency,
  price_per_unit, currency, city, state_region, country, status, is_synthetic
)
VALUES
  -- 1. Active sawdust listing in tonnes (compatible with buyer req in kg!)
  (
    '00000000-0000-4000-8000-000000002001',
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000001001',
    'Untreated Hardwood Sawdust',
    'Wood & Biomass',
    'Kiln-Dried Oak Sawdust Fines — Bulk Bags',
    'Source: Solid red oak furniture components. Process: CNC routing and drum sanding. Composition: ~95% untreated hardwood fines, trace birch dust. Condition: Dry, indoor-stored in FIBCs. Treatments: None (kiln-dried only). Contamination: No MDF, adhesives, or paint expected.',
    't', 12.5000, 1.0000, 4.0000, 'weekly',
    65.0000, 'USD', 'Portland', 'OR', 'USA', 'active', true
  ),
  -- 2. Active cotton textile offcuts in kg
  (
    '00000000-0000-4000-8000-000000002002',
    '00000000-0000-4000-8000-000000000102',
    '00000000-0000-4000-8000-000000001002',
    'Cotton Textile Offcuts',
    'Textiles & Fibers',
    'Sorted White 100% Cotton Woven Cuttings',
    'Source: Woven shirting fabric rolls. Process: Automated die cutting. Composition: Pre-consumer 100% cotton, undyed white. Condition: Clean, compressed bales. Treatments: Standard fabric finishing only. Contamination: Low; segregated from poly-cotton lines.',
    'kg', 2500.0000, 250.0000, 800.0000, 'weekly',
    0.4500, 'USD', 'Coimbatore', 'TN', 'India', 'active', true
  ),
  -- 3. Active metal scrap in kg
  (
    '00000000-0000-4000-8000-000000002003',
    '00000000-0000-4000-8000-000000000103',
    '00000000-0000-4000-8000-000000001003',
    'Mild Steel Sheet Scrap',
    'Metals',
    'Cold-Rolled Mild Steel Laser Skeletons',
    'Source: 2mm CRCA sheet stock. Process: Fiber laser cutting. Composition: Unalloyed mild steel. Condition: Stacked on skids, covered yard. Treatments: Light mill oil only. Contamination: Minimal; separated from stainless and aluminum.',
    'kg', 4200.0000, 500.0000, 1500.0000, 'monthly',
    0.3200, 'USD', 'Pune', 'MH', 'India', 'active', true
  ),
  -- 4. Active plastic waste in kg (with stock BELOW MOQ — recorded, NOT fulfillable!)
  (
    '00000000-0000-4000-8000-000000002004',
    '00000000-0000-4000-8000-000000000104',
    '00000000-0000-4000-8000-000000001004',
    'HDPE Regrind & Runners',
    'Plastics & Polymers',
    'Clean Natural HDPE Injection Runners (Low Stock)',
    'Source: Virgin natural HDPE resin pellets. Process: Injection molding. Composition: Single-polymer natural HDPE sprues. Condition: Dry gaylord boxes. Treatments: Unmodified. Contamination: None reported.',
    'kg', 80.0000, 150.0000, 300.0000, 'monthly',
    0.8500, 'USD', 'Austin', 'TX', 'USA', 'active', true
  ),
  -- 5. Active cardboard in tonnes
  (
    '00000000-0000-4000-8000-000000002005',
    '00000000-0000-4000-8000-000000000105',
    '00000000-0000-4000-8000-000000001005',
    'Old Corrugated Cardboard (OCC)',
    'Paper & Packaging',
    'Baled Dry OCC Shipping Cartons',
    'Source: Incoming ingredient packaging. Process: Manual depackaging and horizontal baling. Composition: Uncoated corrugated kraft board. Condition: Dry indoor warehouse bales. Treatments: None. Contamination: Occasional tape/labels.',
    't', 6.2500, 0.5000, 2.0000, 'monthly',
    110.0000, 'USD', 'Fresno', 'CA', 'USA', 'active', true
  ),
  -- 6. Active rice husk in kg
  (
    '00000000-0000-4000-8000-000000002006',
    '00000000-0000-4000-8000-000000000105',
    '00000000-0000-4000-8000-000000001006',
    'Rice Husk',
    'Agricultural Residues',
    'Dry Milled Rice Husk — Silo Discharge',
    'Source: Whole paddy rice. Process: Mechanical hulling. Composition: Natural fibrous rice hulls. Condition: Low-moisture bulk stream. Treatments: None. Contamination: Minimal natural grain dust.',
    'kg', 8000.0000, 1000.0000, 3500.0000, 'weekly',
    0.0900, 'USD', 'Fresno', 'CA', 'USA', 'active', true
  ),
  -- 7. Active wood pallets in COUNT dimension (incompatible with mass!)
  (
    '00000000-0000-4000-8000-000000002007',
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000001007',
    'Reclaimed Wood Pallets',
    'Wood & Biomass',
    'Used 48x40 Inch Timber Shipping Pallets',
    'Source: Inbound lumber deliveries. Process: Unloading and sorting. Composition: Mixed softwood pallet assemblies. Condition: Structurally intact, used grade B. Treatments: Heat-treated stamp on most units. Contamination: Minor surface scuffs.',
    'unit', 120.0000, 20.0000, 40.0000, 'monthly',
    4.5000, 'USD', 'Portland', 'OR', 'USA', 'active', true
  ),
  -- 8. Active fluid in VOLUME dimension (incompatible with mass!)
  (
    '00000000-0000-4000-8000-000000002008',
    '00000000-0000-4000-8000-000000000103',
    '00000000-0000-4000-8000-000000001008',
    'Used Industrial Coolant',
    'Industrial Fluids',
    'Collected Water-Soluble Machining Coolant (Volume)',
    'Source: CNC machining sumps. Process: Metal cutting emulsion replacement. Composition: Spent semi-synthetic coolant. Condition: Stored in sealed IBC totes. Treatments: Coarse chip settling only. Contamination: Trace tramp oil and fine metal particles.',
    'm3', 2.5000, 0.5000, 1.0000, 'quarterly',
    15.0000, 'USD', 'Pune', 'MH', 'India', 'active', true
  ),
  -- 9. Draft listing (must NOT appear to other businesses under RLS!)
  (
    '00000000-0000-4000-8000-000000002009',
    '00000000-0000-4000-8000-000000000101',
    '00000000-0000-4000-8000-000000001001',
    'Untreated Hardwood Sawdust',
    'Wood & Biomass',
    'DRAFT Internal Birch Offcuts Lot',
    'Internal draft listing not yet published. Should remain invisible to non-member authenticated users.',
    'kg', 500.0000, 50.0000, NULL, NULL,
    0.0500, 'USD', 'Portland', 'OR', 'USA', 'draft', true
  ),
  -- 10. Paused listing (must NOT appear to other businesses under RLS!)
  (
    '00000000-0000-4000-8000-000000002010',
    '00000000-0000-4000-8000-000000000102',
    '00000000-0000-4000-8000-000000001002',
    'Cotton Textile Offcuts',
    'Textiles & Fibers',
    'PAUSED Dyed Cotton Knit Offcuts',
    'Temporarily paused while verifying dye lot segregation before re-listing.',
    'kg', 900.0000, 100.0000, 300.0000, 'weekly',
    0.3000, 'USD', 'Coimbatore', 'TN', 'India', 'paused', true
  )
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 4. Buyer Requirements (reverse marketplace, compatible & incompatible quantities/units)
-- ============================================================================

INSERT INTO public.buyer_requirements (
  id, business_id, material_id, title, requested_material, material_category,
  intended_application, description, required_quantity, unit,
  target_price_per_unit, max_total_budget, conventional_baseline_price_per_unit, currency,
  acceptable_alternatives, city, state_region, country, max_distance_km, status, is_synthetic
)
VALUES
  -- 1. Eligible cross-unit match with listing 2001 (3000 kg = 3 t, within [1 t, 12.5 t])
  (
    '00000000-0000-4000-8000-000000003001',
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000001001',
    'Dry Untreated Sawdust for Biomass Pellets',
    'Untreated Hardwood Sawdust',
    'Wood & Biomass',
    'Industrial heating pellet production',
    'Seeking dry, glue-free hardwood sawdust or shavings suitable for pelletizing without chemical binders.',
    3000.0000, 'kg', 0.0800, 300.0000, 0.1400, 'USD',
    ARRAY['Rice Husk', 'Softwood Shavings'], 'Eugene', 'OR', 'USA', 250.00, 'active', true
  ),
  -- 2. Below-MOQ test against listing 2001 (500 kg = 0.5 t < 1 t MOQ!)
  (
    '00000000-0000-4000-8000-000000003002',
    '00000000-0000-4000-8000-000000000201',
    '00000000-0000-4000-8000-000000001001',
    'Small Trial Lot of Hardwood Sawdust',
    'Untreated Hardwood Sawdust',
    'Wood & Biomass',
    'Small-batch pellet die testing',
    'Seeking 500 kg dry untreated wood fines for die compression trials.',
    500.0000, 'kg', 0.1000, 60.0000, NULL, 'USD',
    ARRAY['Rice Husk'], 'Eugene', 'OR', 'USA', 200.00, 'active', true
  ),
  -- 3. Eligible match with listing 2002 (1200 kg within [250 kg, 2500 kg])
  (
    '00000000-0000-4000-8000-000000003003',
    '00000000-0000-4000-8000-000000000202',
    '00000000-0000-4000-8000-000000001002',
    'Clean Cotton Offcuts for Nonwoven Insulation',
    'Cotton Textile Offcuts',
    'Textiles & Fibers',
    'Acoustic nonwoven felt manufacturing',
    'Looking for sorted pre-consumer white or light cotton fabric remnants for mechanical fiber opening.',
    1200.0000, 'kg', 0.5000, 750.0000, 0.9000, 'USD',
    ARRAY['Denim Offcuts'], 'Chennai', 'TN', 'India', 600.00, 'active', true
  ),
  -- 4. Exceeds-stock test against listing 2003 (6000 kg > 4200 kg available!)
  (
    '00000000-0000-4000-8000-000000003004',
    '00000000-0000-4000-8000-000000000203',
    '00000000-0000-4000-8000-000000001003',
    'Bulk Mild Steel Scrap for Remelt Batch',
    'Mild Steel Sheet Scrap',
    'Metals',
    'Electric induction furnace feedstock',
    'Requires 6 metric tonnes equivalent of segregated carbon steel scrap for next furnace batch.',
    6000.0000, 'kg', 0.3500, 2200.0000, 0.4800, 'USD',
    ARRAY[]::text[], 'Mumbai', 'MH', 'India', 300.00, 'active', true
  ),
  -- 5. Eligible cross-unit cardboard match with listing 2005 (2500 kg = 2.5 t within [0.5 t, 6.25 t])
  (
    '00000000-0000-4000-8000-000000003005',
    '00000000-0000-4000-8000-000000000204',
    '00000000-0000-4000-8000-000000001005',
    'Corrugated Cardboard for Molded Pulp Packaging',
    'Old Corrugated Cardboard (OCC)',
    'Paper & Packaging',
    'Repulped protective packaging trays',
    'Requires clean, dry baled corrugated cardboard free from grease and heavy plastic lamination.',
    2500.0000, 'kg', 0.1200, 350.0000, 0.2200, 'USD',
    ARRAY['Kraft Paper Trim'], 'Sacramento', 'CA', 'USA', 350.00, 'active', true
  ),
  -- 6. Volume-dimension requirement (compatible with listing 2008: 1000 l = 1 m3!)
  (
    '00000000-0000-4000-8000-000000003006',
    '00000000-0000-4000-8000-000000000203',
    '00000000-0000-4000-8000-000000001008',
    'Used Coolant Collection Lot (Litres)',
    'Used Industrial Coolant',
    'Industrial Fluids',
    'Authorized coolant reclamation processing',
    'Looking for 1000 L batches of spent water-soluble cutting fluid in sealed IBC containers.',
    1000.0000, 'l', 20.0000, 25000.0000, NULL, 'USD',
    ARRAY[]::text[], 'Mumbai', 'MH', 'India', 300.00, 'active', true
  ),
  -- 7. Draft requirement (must NOT appear to other businesses under RLS!)
  (
    '00000000-0000-4000-8000-000000003007',
    '00000000-0000-4000-8000-000000000204',
    NULL,
    'DRAFT Future Hemp Fiber Evaluation',
    'Agricultural Plant Fiber',
    'Agricultural Residues',
    'Internal R&D molding trials',
    'Private draft requirement for internal evaluation; must not be visible to external users.',
    400.0000, 'kg', NULL, NULL, NULL, 'USD',
    ARRAY['Rice Husk'], 'Sacramento', 'CA', 'USA', NULL, 'draft', true
  )
ON CONFLICT (id) DO NOTHING;
