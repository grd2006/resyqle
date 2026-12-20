# Resyqle — Architecture

- **Official Project Name:** Resyqle
- **Official Tagline:** Waste Trading. Connecting Resources. Empowering Businesses.

## 1. Architectural Principles

- **Feature-oriented modularity:** Group UI, hooks, actions, and helpers by business domain under `src/features/`.
- **Thin App Router layer:** Keep route files under `src/app/` focused on layout, data loading, and composition.
- **Deterministic core:** Isolate unit normalization, quantity eligibility filtering, procurement cost/yield arithmetic, and inventory state rules inside pure TypeScript modules (`src/lib/domain/`).
- **Shared AI infrastructure:** All four AI pipelines share one server-only integration layer (`src/lib/ai/`) using `@google/genai` (Gemini generation + Gemini Embeddings) with strict Zod response validation.
- **Security boundary:** Keep `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and privileged DB/AI calls strictly server-side. Validate all inputs on the server.
- **Type safety:** TypeScript strict mode (`strict: true`) with `@/*` path alias resolving to `./src/*`.

## 2. Technology Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js (App Router, Turbopack) |
| UI Library | React, TypeScript (strict), Tailwind CSS v4, shadcn/ui, Lucide React |
| Motion & Charts | Framer Motion, Recharts |
| Backend & Database | Supabase PostgreSQL, Supabase Auth, Supabase Storage, pgvector |
| AI & Embeddings | Google Gemini API (`@google/genai`), Gemini Embeddings |
| Validation | Zod |
| Package Manager | npm |
| Hosting | Vercel |

> Note: Next.js 16.5.3 ships with `cacheComponents: true`, `partialPrefetching: true`, and `@tailwindcss/turbopack` for Tailwind CSS v4.

## 3. Folder Structure

```text
Resyqle/
├── docs/                       # Specifications, architecture, plan, progress log
├── public/                     # Static public assets
├── src/
│   ├── app/                    # Next.js App Router pages, layouts, route handlers
│   ├── components/
│   │   ├── ui/                 # shadcn/ui primitives
│   │   ├── layout/             # Shared layout shells (header, footer, nav)
│   │   └── shared/             # Cross-feature UI states & reusable helpers
│   ├── config/                 # Non-secret config & branding constants
│   ├── features/
│   │   ├── auth/               # Authentication flows
│   │   ├── profiles/           # Business profiles & operational info
│   │   ├── listings/           # Waste listing creation & management
│   │   ├── requirements/       # Buyer material requirements management
│   │   ├── marketplace/        # Supply & reverse demand marketplace
│   │   ├── discovery/          # Waste & Resource Discovery workflows
│   │   ├── substitution/       # Material Substitution & side-by-side comparison
│   │   ├── matching/           # Intelligent Matching UI & workflows
│   │   ├── calculator/         # Procurement cost calculator UI
│   │   ├── exchanges/          # Exchange request lifecycle & inventory updates
│   │   └── impact/             # Completed exchange metrics & savings tracking
│   ├── lib/
│   │   ├── ai/                 # Shared server-only Gemini & embeddings client
│   │   ├── db/                 # Database query / repository layer
│   │   ├── domain/             # Pure deterministic business logic
│   │   ├── supabase/           # Supabase client, server, admin, storage utilities
│   │   ├── validation/         # Shared Zod schemas
│   │   └── utils.ts            # shadcn/ui class merging helper
│   ├── server/
│   │   └── services/           # Server-only orchestration services
│   └── types/                  # Shared TypeScript definitions
├── .env.example                # Environment variable placeholders (no secrets)
├── AGENTS.md                   # Persistent coding agent instructions
├── components.json             # shadcn/ui configuration
├── eslint.config.mjs           # ESLint flat config
├── next.config.ts              # Next.js configuration
├── package.json                # Package manifest ("name": "resyqle")
└── tsconfig.json               # TypeScript strict configuration
```

## 4. Database Architecture & Security Boundaries (Phase 2.1 Deployed & Verified)

### 4.1 Supabase Client Architecture (`src/lib/supabase/`)

- **Browser client (`src/lib/supabase/client.ts`):** Uses `createBrowserClient` from `@supabase/ssr` with public credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Safe for Client Components; respects RLS.
- **Server client (`src/lib/supabase/server.ts`):** Protected with Next.js build-time `import "server-only"`. Uses `createServerClient` from `@supabase/ssr` with Next.js 16 async `cookies()`. Preserves caller authentication context and enforces RLS. Never shared across requests.
- **Privileged server client (`src/lib/supabase/admin.ts`):** Protected with build-time `import "server-only"` and runtime browser guard. Uses `createClient` from `@supabase/supabase-js` with `SUPABASE_SERVICE_ROLE_KEY`, `autoRefreshToken: false`, `persistSession: false`, and `detectSessionInUrl: false`. Reserved strictly for explicitly justified privileged backend operations.
- **Session refresh (`src/lib/supabase/proxy.ts` + `src/proxy.ts`):** Uses the Next.js 16 `proxy.ts` convention (replacing deprecated `middleware.ts`). Calls `supabase.auth.getClaims()` and forwards both refreshed cookies and `@supabase/ssr` v0.12+ cache-control headers.

### 4.2 Environment Validation (`src/lib/env/`)

- `src/lib/env/public.ts` validates public configuration including verifying `NEXT_PUBLIC_SUPABASE_URL` is a base project URL (not `/rest/v1`).
- `src/lib/env/server.ts` enforces build-time `import "server-only"` plus a runtime server-only guard and separates `getSupabaseAdminEnv()` from `getGeminiEnv()` so missing Gemini credentials never block database or build operations.

### 4.3 Entity-Relationship Overview

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  AUTH_USERS ||--o{ BUSINESS_MEMBERS : joins
  BUSINESSES ||--o{ BUSINESS_MEMBERS : has
  BUSINESSES ||--|| BUSINESS_PRIVATE_DETAILS : separates_private
  BUSINESSES ||--o{ WASTE_LISTINGS : publishes
  BUSINESSES ||--o{ BUYER_REQUIREMENTS : posts
  BUSINESSES ||--o{ DISCOVERY_RECOMMENDATIONS : owns
  MATERIALS ||--o{ MATERIAL_APPLICATIONS : has
  MATERIALS ||--o{ MATERIAL_SUBSTITUTIONS : original
  MATERIALS ||--o{ MATERIAL_SUBSTITUTIONS : substitute
  MATERIALS ||--o{ WASTE_LISTINGS : categorizes
  MATERIALS ||--o{ BUYER_REQUIREMENTS : categorizes
  WASTE_LISTINGS ||--o{ MATCHES : candidate
  BUYER_REQUIREMENTS ||--o{ MATCHES : target
  WASTE_LISTINGS ||--o{ EXCHANGE_REQUESTS : fulfills
  BUYER_REQUIREMENTS ||--o{ EXCHANGE_REQUESTS : optional_link
  EXCHANGE_REQUESTS ||--o| INVENTORY_RESERVATIONS : holds
  EXCHANGE_REQUESTS ||--o| EXCHANGES : finalizes
  EXCHANGE_REQUESTS ||--o| BUYER_EXCHANGE_BENCHMARKS : buyer_private
  INVENTORY_RESERVATIONS ||--o| EXCHANGES : consumes
  BUSINESSES ||--o{ EXCHANGE_REQUESTS : producer_or_buyer
  BUSINESSES ||--o{ EXCHANGES : producer_or_buyer
```

### 4.4 Inventory Accounting & Exchange Lifecycle

- **Single coherent accounting model on `waste_listings`:**
  - `available_quantity` = total physical stock currently on hand (including active reserved holds).
  - `reserved_quantity` = sum of active `inventory_reservations.reserved_quantity` (same listing unit).
  - `unreserved_quantity` = generated column `available_quantity - reserved_quantity`.
  - `estimated_generation_quantity` is strictly informational and **never** counted as available stock.
- **Buyer-private procurement benchmarks (`buyer_exchange_benchmarks`):** Isolated 1:1 from shared `exchange_requests`/`exchanges` so producers can never read a buyer's baseline price, transport/processing costs, or estimated buyer savings via direct queries, views, or RPC responses.
- **Protected mutations:** `authenticated` clients have `SELECT`-only grants on `exchange_requests`, `inventory_reservations`, `exchanges`, and `buyer_exchange_benchmarks`. Direct writes to `reserved_quantity` are blocked by the `protect_listing_inventory_fields` trigger.
- **Concurrency-safe last-owner safeguard:** `protect_last_business_owner` locks the parent `businesses` row `FOR UPDATE` before checking remaining owners, preventing removal or demotion of the last owner even under simultaneous requests (while allowing cascading delete of an entire business).
- **Atomic PostgreSQL RPCs (`SECURITY DEFINER`, `SET search_path = ''`, `FOR UPDATE` row locking):**
  - `create_exchange_request` — validates buyer membership, active/published listing, dimension-safe unit conversion, optional yield-adjusted gross quantity, `MOQ <= gross_qty <= unreserved_quantity`, captures immutable listing snapshot, and stores optional buyer benchmark fields strictly in `buyer_exchange_benchmarks`.
  - `accept_exchange_request` — locks request & listing, re-checks MOQ and unreserved stock, creates single `inventory_reservations` row, increments `reserved_quantity`, transitions `pending -> accepted`, and immediately resets `app.allow_inventory_mutation`.
  - `reject_exchange_request` — producer rejects a `pending` request.
  - `cancel_exchange_request` — cancels `pending` or `accepted` requests; releases active reservation and decrements `reserved_quantity` atomically once, resetting `app.allow_inventory_mutation`.
  - `complete_exchange` — producer completes an `accepted` request; decrements both `available_quantity` and `reserved_quantity` once, marks reservation `consumed`, inserts immutable `exchanges` record (`total_material_value` only), updates buyer-private `buyer_exchange_benchmarks` internally without returning it to producer, and resets `app.allow_inventory_mutation`.
  - `update_buyer_exchange_benchmark` — buyer-only RPC to update private baseline/actual transport/processing costs and recompute `estimated_buyer_savings`.

### 4.5 Row Level Security & Explicit Grants

- Default anonymous (`anon`) access is denied across all 15 application tables and functions.
- Explicit least-privilege `GRANT` statements are defined in `supabase/migrations/20261219000900_grants_and_rls.sql`.
- Column-level `SELECT` grants exclude `created_by` on `businesses`, `waste_listings`, and `buyer_requirements`, and exclude `conventional_baseline_price_per_unit` on `buyer_requirements` from `authenticated` direct queries.
- Non-recursive `SECURITY DEFINER` helpers (`is_business_member`, `has_business_role`, `is_business_published`) evaluate membership cleanly.
- Private contact and operational data resides exclusively in `business_private_details`, separated from public-safe `businesses`.
- `impact_summary_by_unit` is a `security_invoker = true` view grouped by `(business_id, role, unit, currency)` with each `UNION ALL` branch scoped to `is_business_member(...)` so participants never see the counterparty's aggregated summary row or savings.

### 4.6 pgvector & Semantic Search

- `vector` extension enabled in the `extensions` schema (`extensions.vector(768)` on `materials`, `waste_listings`, and `buyer_requirements`).
- Matches the configured `gemini-embedding-2` output dimension (`768`).
- `CHECK` constraints guarantee `embedding`, `embedding_model`, and `embedding_updated_at` are either all `NULL` or all populated together.
- Partial HNSW cosine indexes (`vector_cosine_ops`) index only non-null embeddings.
- `match_waste_listings_semantic` and `match_buyer_requirements_semantic` run as `SECURITY INVOKER` (RLS enforced natively), guard against `NULL` query vectors, filter strictly by `embedding_model`, and apply deterministic `status` / MOQ / unreserved-stock filters before similarity ordering.

### 4.7 Migration & Type Generation Workflow

- All 9 migrations under `supabase/migrations/` (`20261219000100` through `20261219000900`) are deployed to `Resyqle (xnxyystgpckdnhtedlbl)`.
- Authoritative generated database types live in `src/types/database.types.ts` (UTF-8, no BOM; generated via `npx supabase gen types typescript --linked --schema public`).
- Synthetic seed data lives in `supabase/seed.sql` (`is_synthetic = true`; not loaded into the remote database).

## 5. Phase 5 & 5.1 AI Pipeline Architecture (Completed)

See [docs/AI_ARCHITECTURE.md](AI_ARCHITECTURE.md) for full details on verified models, structured output, embedding prefix strategy, retry/fallback behavior, sanitized provider error diagnostics (`src/lib/ai/error-utils.ts`), privacy boundaries, OS environment variable precedence troubleshooting, and known V1 limitations.

```text
User / Business Context (explicit AI notice confirmed)
        │
        ▼
Intelligence Server Actions (src/features/intelligence/actions.ts)
        │
        ├─► Auth, Membership, Capability & Throttle Checks (RLS enforced)
        ├─► Shared Gemini Layer (src/lib/ai/)             [gemini-helium / gemini-4-hydrogen, thinkingLevel: LOW, Zod, redacted diagnostics]
        ├─► Embedding Lifecycle (src/server/services/embeddings.ts)  [gemini-embedding-2, 768 dims, updated_at guard]
        ├─► Semantic + Deterministic Matching (src/server/services/matching.ts)
        │     ├─► Buyer-to-Producer: match_waste_listings_semantic (p_limit=50) + checkQuantityEligibility()
        │     └─► Producer-to-Buyer: match_buyer_requirements_semantic (p_limit=100) + checkQuantityEligibility()
        └─► Persistence: discovery_recommendations (private) & matches (sparse eligible pairs only)
```

## 11. Phase 8 Public Presentation & Production Deployment Notes (Completed)

- **Public indexing & social metadata:** `src/app/icon.svg` mirrors `BrandMark` (default Next.js `favicon.ico` removed); `src/app/opengraph-image.tsx` generates a 1200×630 PNG social card via `next/og`; `src/app/layout.tsx` configures `metadataBase` (from `NEXT_PUBLIC_SITE_URL` when set), Open Graph, and Twitter metadata; `src/app/robots.ts` allows `/` and disallows all private/auth prefixes.
- **Public landing page (`/`):** Remains statically prerenderable under `cacheComponents: true` while `src/features/landing/landing-auth-nav.tsx` performs a lightweight non-blocking client auth check to surface **Open Dashboard** for signed-in visitors.
- **Vercel runtime config:** Exports `maxDuration = 60` on the three AI pages (`/intelligence/discovery`, `/intelligence/alternatives`, `/intelligence/matches`) to cover the 45-second bounded AI deadline. No `vercel.json` required.
- **Minimal production secrets:** `createAdminClient()` / `SUPABASE_SERVICE_ROLE_KEY` is not referenced in any ordinary runtime route, Server Action, or AI service and should be omitted from Vercel production environment variables. See [docs/DEMO_GUIDE.md](DEMO_GUIDE.md) for deployment, Supabase Auth redirect URLs, optional synthetic demo SQL, and smoke test steps.

## 10. Phase 7 Exchange Management & Impact Tracking Architecture (Completed & Accepted)

- **Status:** Accepted by the owner based on `68/68` automated tests (`22` suites), `20/20` live remote Supabase integration tests (including concurrent inventory reservation and buyer-private benchmark isolation), `32/32` compiled production routes, `0` credential leaks across `45` static files, `0` HTML nesting violations, and verified synthetic test-data cleanup. Exhaustive manual browser verification was explicitly waived due to hackathon time constraints. **Resyqle V1 feature implementation is complete** (no new dependencies or database migrations).

- **Routes (protected by `src/lib/supabase/proxy.ts` + server-side auth/membership checks inside `<Suspense>`):**
  - `/exchanges` — Role-aware Incoming (producer) / Outgoing (buyer) tabs, status filter, material search, bounded pagination (`12`/page).
  - `/exchanges/new?listing=<uuid>[&requirement=<uuid>]` — Server-loaded active listing (and optional owned requirement), deterministic RPC-parity preview, distinct **Material purchase value** vs. **Estimated landed cost**, and optional buyer-private benchmark fields.
  - `/exchanges/[id]` — Immutable accepted/completed snapshot, recorded timestamps only, active/released/consumed reservation status, `ConfirmDialog`-guarded lifecycle actions, and buyer-only private benchmark editor.
  - `/impact` — Role-separated **Producer (outgoing)** and **Buyer (incoming)** sections, completed exchanges only, dimension-grouped quantities, currency-separated values, buyer savings coverage count, Recharts `MonthlyExchangeCountChart` (`isAnimationActive={false}`), and recent completed exchanges.
- **RPC-only mutations (`src/features/exchanges/actions.ts`):** All state changes delegate strictly to deployed PostgreSQL RPCs (`create_exchange_request`, `accept_exchange_request`, `reject_exchange_request`, `cancel_exchange_request`, `complete_exchange`, `update_buyer_exchange_benchmark`). Server Actions verify live listing price/currency before submission and map database errors through `mapExchangeRpcError()` (`src/lib/validation/exchanges.ts`) without leaking SQL internals.
- **Role-aware lifecycle matrix (`getAvailableExchangeActions`):** `create` = buyer (non-own active listing); `accept` / `reject` = producer (`pending`); `cancel` = buyer or producer (`pending` or `accepted`); `complete` = producer (`accepted`); `update_buyer_exchange_benchmark` = buyer participant only.
- **Rounding & benchmark parity:** `calculateProcurementCost()` matches `create_exchange_request` `ceil4` cross-unit rounding (`ceil((usable / yield) * 10000) / 10000`, then `ceil(convert_quantity(...) * 10000) / 10000`). Because `complete_exchange` and `update_buyer_exchange_benchmark` multiply `conventional_baseline_price_per_unit` by `agreed_quantity_in_listing_unit * COALESCE(usable_yield_fraction, 1)`, UI labels explicitly specify **"per usable `<listing.unit>`"** (with `convertBenchmarkPriceToListingUnit()` available for cross-unit conversions).
- **Buyer-private benchmark isolation (`src/lib/db/exchanges.ts`):** Explicit column lists (`EXCHANGE_REQUEST_COLUMNS`, `RESERVATION_COLUMNS`, `EXCHANGE_COLUMNS`, `BENCHMARK_COLUMNS`) with zero `.select("*")`. `getExchangeDetail()` queries `buyer_exchange_benchmarks` strictly only when the caller is the buyer participant. `impact_summary_by_unit` runs as `security_invoker = true` with `total_estimated_buyer_savings` returning `NULL` for producers.
- **Honest impact methodology:** Aggregates completed exchanges only, separates producer outgoing and buyer incoming roles to avoid double-counting for dual-role businesses, never adds incompatible unit dimensions or currencies, reports missing benchmarks honestly via coverage counts (no silent zero substitution), presents negative savings as additional cost, and makes **no fabricated CO2 or landfill-diversion claims**.

## 9. Phase 6 & 6.1 Procurement Cost Calculator & Comparison Architecture (Completed)

- **Routes (Buyer-only, protected by `proxy.ts` + server-side `is_buyer` checks):** `/procurement/calculator` and `/procurement/comparison`.
- **Deterministic domain (`src/lib/domain/procurement.ts`, `src/lib/validation/procurement.ts`):** Pure TypeScript calculations reusing `ceilToQuantityPrecision`, `convertQuantity`, and `checkQuantityEligibility`. Never performs fictional currency conversion or assumes transport/processing costs are per-unit. Zero AI calls required.
- **Formulas & rounding:** `gross = ceil4(usable / yield_fraction)`, `loss = gross - usable`, `material_cost = gross_in_listing_unit * price_per_unit`, `total = material_cost + transport_total + processing_total`, `effective_unit_cost = total / usable`, `savings = conventional_total - total`, `savings_pct = conventional_total > 0 ? round2((savings / conventional_total) * 100) : null`.
- **Eligibility & comparison:** Enforces `MOQ <= gross_in_listing_unit <= unreserved_quantity` (ignoring `estimated_generation_quantity`). `findLowestCostEligibleId()` highlights the lowest cost **only** among eligible, currency-compatible alternatives with complete cost data — never claiming a cheapest material is technically best.
- **Privacy & persistence:** Ephemeral browser state (no new DB table). Buyer conventional benchmarks never leave the browser and `conventional_baseline_price_per_unit` remains excluded from `authenticated` `SELECT` grants. Only validated listing/requirement/recommendation UUIDs are passed in query strings.
- **Hydration safety (Phase 6.1):** Eligibility banner inside `<AlertDescription>` uses `<span className="block ...">` (never nested `<p>`, enforced by static regression test in `phase6.test.ts`); comparison alternative slots use deterministic `alt-${slotNum}` IDs with a `nextIdRef` counter on client add (never `Math.random()` during SSR).
- **Known V1 limitations:** Ephemeral browser state; listing selectors load the latest `60` active listings (`?listing=<id>` supported for any listing); Recharts bars use `isAnimationActive={false}`.

## 8. Phase 4 Two-Way Marketplace Architecture

- **Routes:**
  - Supply & reverse marketplace: `/marketplace` (`?view=supply|demand`), `/marketplace/listings/[id]`, `/marketplace/requirements/[id]`.
  - Producer management: `/listings`, `/listings/new`, `/listings/[id]/edit`.
  - Buyer management: `/requirements`, `/requirements/new`, `/requirements/[id]/edit`.
- **Proxy & Auth:** All marketplace, listing, and requirement prefixes are added to `PROTECTED_PREFIXES` in `src/lib/supabase/proxy.ts`. Every Server Component runs inside `<Suspense>` and starts with `await getAuthenticatedUser()` (preserving the Phase 3.1 `await connection()` boundary).
- **Explicit column selection (`src/lib/db/marketplace.ts`):** Centralizes `WASTE_LISTING_COLUMNS`, `BUYER_REQUIREMENT_COLUMNS`, `PUBLIC_BUSINESS_EMBED`, and `PUBLIC_BUYER_EMBED`. Zero `.select("*")` calls; `created_by` and `conventional_baseline_price_per_unit` are never queried through ordinary marketplace routes.
- **Validation (`src/lib/validation/marketplace.ts`):** Strict Zod schemas enforcing decimal precision (up to 4 decimals), positive MOQ, nonnegative stock/price (allowing `0`), shared unit per listing, `available_quantity >= minimum_order_quantity` when publishing (`status = 'active'`), frequency required when estimated generation quantity is set, and safe LIKE/PostgREST query sanitization.
- **Inventory integrity:** Listing forms and actions never insert `reserved_quantity` or write generated `unreserved_quantity`. Updates prevent lowering `available_quantity` below `reserved_quantity` or changing `unit` while reservations exist (matching database triggers). Deletion is restricted to `owner`/`admin` on `draft` or `archived` records with `reserved_quantity = 0`; active listings/requirements use safe archival.
- **Search, filtering & pagination:** Parameterized Supabase queries with bounded pagination (`12` per page), controlled URL-synchronized filter state (`src/features/marketplace/marketplace-filters.tsx` remounted via URL-derived `key`), inline validation (never silently ignoring invalid filters), and explicit currency/unit safety before price or quantity sorting.
  - **Supply (`searchSupplyMarketplace`):** Enforces deterministic cross-unit quantity eligibility (`checkQuantityEligibility()`) and normalized `price_asc` / `price_desc` sorting when quantity + unit eligibility filtering is active. *(Known limitation: fetches up to `100` candidate rows before in-memory post-filtering when `industry` or cross-unit `requiredQuantity` filtering is active.)*
  - **Reverse / Buyer Demand (`searchReverseMarketplace`):** Supports `minQty`, `maxQty`, `minPrice` (strictly against `target_price_per_unit`, excluding `null` target prices, mismatched currencies, and incompatible units — never using `max_total_budget` or `conventional_baseline_price_per_unit`), and 5 sort options (`recent`, `qty_desc`, `qty_asc`, `price_desc`, `price_asc` with `null` prices sorted last). Uses shared `getCompatibleUnits()` / `normalizeUnitPrice()` and `validateDemandFilters()` / `filterAndSortReverseMarketplaceItems()`. Scans matching rows in deterministic batches (`500` rows/batch, `ORDER BY created_at DESC, id DESC`, cap `5,000`) before slicing pagination, surfacing an explicit truncation warning if exceeded.
- **Phase 5 integration points:** `waste_listings` and `buyer_requirements` now supply real, structured, RLS-protected records ready for Gemini embeddings (`embedding`, `embedding_model`, `embedding_updated_at`), AI discovery confirmation workflows, substitution trade-offs, and deterministic-first matching (`match_waste_listings_semantic` / `match_buyer_requirements_semantic`).

## 7. Phase 3 Auth, Routing & Shell Architecture

- **Visual Direction:** `Premium Sustainable SaaS` (light-first `#F7F8F4`, deep forest-green sidebar `#122C24`, primary green `#287D55`, `Manrope` + `Inter`). See [docs/DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
- **Supabase Auth (`@supabase/ssr`):** Email/password auth with `mailer_autoconfirm: false` (email confirmation required). No OAuth providers configured.
- **Public routes:** `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback` (handles both PKCE `?code=` and `?token_hash=&type=` verification).
- **Protected routes:** `/onboarding`, `/dashboard`, `/profile`, `/settings/business`.
- **Two-layer route protection:**
  1. `src/proxy.ts` → `src/lib/supabase/proxy.ts` refreshes session cookies via `getClaims()` and redirects unauthenticated requests away from protected routes with zero database queries in Proxy.
  2. Server Components and Server Actions perform authoritative `getUser()` and `business_members` checks (`src/lib/db/queries.ts`) behind `<Suspense>` boundaries (required by Next.js 16 `cacheComponents: true`).
- **Explicit column selection:** `src/lib/db/queries.ts` centralizes `BUSINESS_PUBLIC_COLUMNS` (excludes `created_by`), `BUSINESS_PRIVATE_COLUMNS`, and `PROFILE_COLUMNS`. Never use `.select("*")` on `businesses`, `waste_listings`, or `buyer_requirements`.
- **Business capabilities vs. membership roles:** `is_producer`/`is_buyer` govern role-aware navigation and workflows; `business_members.role` (`owner`, `admin`, `member`) governs profile editing permissions (enforced both server-side and by RLS).
- **Onboarding atomicity:** `completeOnboardingAction` calls `create_business_with_owner` (with slug-collision retry and duplicate-membership guard), then persists `business_private_details` and optional `is_published` / `postal_code` updates with recoverable error messaging on partial failure.

## 6. Architectural Decisions Log

| Decision | Rationale |
| --- | --- |
| Use `@google/genai` instead of `@google/generative-ai` | Official current Google Gemini SDK; avoids deprecated library. |
| Include `@supabase/ssr` alongside `@supabase/supabase-js` | Required standard for cookie-based Supabase Auth in Next.js App Router. |
| Use `resyqle` as npm package name while workspace folder is `Resyqle` | npm requires lowercase package names; project branding remains `Resyqle`. |
| Keep `.env.example` tracked while ignoring all other `.env*` files | Allows safe onboarding without risking secret leaks. |
| Redirect npm/temp caches to `D:` during local installs | Host `C:` drive had 0 GB free during Phase 1 initialization; temporary cache directory is removed after verification. |
| Retain `src/config/site.ts` as single branding source of truth | Guarantees exact `Resyqle` name and tagline consistency across metadata and UI. |
