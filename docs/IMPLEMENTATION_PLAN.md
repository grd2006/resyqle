# Resyqle — Implementation Plan

- **Official Project Name:** Resyqle
- **Official Tagline:** Waste Trading. Connecting Resources. Empowering Businesses.

This phased plan tracks planned milestones from initialization to Vercel deployment. Detailed sub-tasks can be refined at the start of each phase.

## Phase 1 — Project Initialization (Completed)

- Inspect workspace and toolchain.
- Initialize Next.js App Router project with TypeScript (strict mode), Tailwind CSS, ESLint, `src/`, and `@/*` alias.
- Initialize `shadcn/ui` and install core compatible dependencies.
- Establish feature-oriented folder structure under `src/`.
- Create project documentation (`docs/`), `AGENTS.md`, `.env.example`, `.gitignore` rules, and `README.md`.
- Create minimal temporary homepage confirming the application runs.
- Verify TypeScript check, ESLint, production build, and dev server startup.

## Phase 2 — Database Architecture and Supabase Integration (Completed — Deployed & Verified in Phase 2.1)

- Configure typed public/server environment validation in `src/lib/env/` (with build-time `import "server-only"` protection).
- Configure Supabase browser, server, admin, and proxy session-refresh helpers in `src/lib/supabase/` and `src/proxy.ts`.
- Enable `pgvector` (`vector(768)`) and deploy 9 SQL migrations under `supabase/migrations/` covering 15 tables (including buyer-private `buyer_exchange_benchmarks`) and the derived `impact_summary_by_unit` view.
- Implement explicit least-privilege grants (including column-level `created_by` and buyer-baseline restrictions), non-recursive RLS policies, inventory & concurrency-safe last-owner triggers, and atomic exchange lifecycle RPCs.
- Generate authoritative `src/types/database.types.ts` via Supabase CLI and remove provisional types.
- Implement shared deterministic measurement unit utilities, procurement cost calculator domain logic, and unit tests.
- Create clearly labeled synthetic seed data (`supabase/seed.sql`, not yet loaded remotely).
- Verify live remote RLS, privacy isolation, last-owner safeguard, concurrent inventory reservation, snapshot immutability, rollback, and `pgvector` semantic search (`11/11` passed; temporary test records cleaned up).

## Phase 3 — Visual Design System, Authentication, Business Onboarding & Application Shell (Completed — Verified in Phase 3.1)

- Implement `Premium Sustainable SaaS` design tokens (`src/app/globals.css`), `Manrope` + `Inter` fonts (`src/app/layout.tsx`), shadcn/ui (`base-nova`) primitives, custom theme-consistent scrollbars, and centralized `BrandMark`.
- Implement authentication flows (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/auth/callback`), Zod validation, non-enumerating errors, and open-redirect protection.
- Add lightweight route protection in `src/lib/supabase/proxy.ts` + authoritative server-side checks inside `<Suspense>` boundaries using `connection()` (Next.js 16 `cacheComponents` + `partialPrefetching`).
- Implement 4-step business onboarding (`/onboarding`) mapped to `create_business_with_owner` and `business_private_details` (with safe client-side redirect and double-click guard).
- Implement deep forest-green sidebar application shell (`src/components/layout/app-shell.tsx`), role-aware navigation, `/dashboard` with real authorized counts and `Coming soon` copy, `/profile`, and `/settings/business` (separating public vs. private fields and enforcing owner/admin edit permissions).
- Replace temporary homepage with editorial `Premium Sustainable SaaS` landing page (`/`).
- Document visual identity and scrollbar conventions in `docs/DESIGN_SYSTEM.md`.
- Verified via agent checks (`lint`, `typecheck`, `25/25` unit tests, `build`, dev/prod cookie SSR checks, secret-leak scan) and **11/11 owner-performed manual browser checks** (recorded in `docs/DEVELOPMENT_PROGRESS.md`).
- *Deferred improvement:* Concurrent simultaneous onboarding requests from the exact same unonboarded user remain unguarded at the DB level because multi-business memberships are permitted.

## Phase 4 — Core Two-Way Marketplace (Completed)

- Waste producer manual listing CRUD (`/listings`, `/listings/new`, `/listings/[id]/edit`) with single shared measurement unit, numeric textboxes, suggested free-text description template, inventory protection awareness, pause/archive, and guarded deletion.
- Resource buyer manual material requirement CRUD (`/requirements`, `/requirements/new`, `/requirements/[id]/edit`) with intended application, acceptable alternatives, public budget guidance (private baseline benchmark deferred), pause/archive, and guarded deletion.
- Supply marketplace and reverse demand marketplace (`/marketplace?view=supply|demand`) with controlled URL-synchronized filter state (`MarketplaceFiltersBar`), search, category/industry/location/unit filters, Supply quantity eligibility & max-price filters, Buyer Demand quantity range (`minQty`/`maxQty`) & minimum target price per unit (`minPrice`) filters, compatible unit conversion, safe currency/unit-normalized sorting, and bounded pagination.
- Listing and requirement detail pages (`/marketplace/listings/[id]`, `/marketplace/requirements/[id]`) with advisory deterministic quantity eligibility checker on listings.
- Activated `Marketplace`, `My Listings`, and `My Requirements` navigation links and live dashboard cards/CTAs.
- Proper loading, empty, error, inline validation, and confirmation dialog states adhering to `Premium Sustainable SaaS`.
- Verified via agent checks (`lint`, `typecheck`, `45/45` unit tests, `23/23` route build, live Phase 4 RLS/CRUD `6/6`, combined filter tests `6/6`, reverse marketplace filter/privacy/sort tests `6/6`) plus **13/13 owner-performed marketplace filter regression checks** and final owner confirmation that the marketplace is working.
- *Known limitations:* Supply marketplace post-filtering still caps candidate fetch at `100` rows when `industry` or cross-unit `requiredQuantity` filtering is active; Buyer Demand scans up to `5,000` active matching rows in deterministic batches with an explicit warning banner if truncated.

## Phase 5 — Shared AI Infrastructure & Intelligence Pipelines (Completed — Verified in Phase 5.1)

- Verified Gemini API configuration in Phase 5.0 (`@google/genai` `3.12.0`, `gemini-helium`, `gemini-4-hydrogen`, `gemini-embedding-2`, `768` dims).
- Built unified server-only AI infrastructure (`src/lib/ai/`: lazy client, `thinkingLevel: "LOW"`, structured JSON + Zod validation, timeouts, bounded retries, fallback, error classification & redaction, in-memory throttle).
- Built `gemini-embedding-2` prefix-based embedding pipeline, optimistic `updated_at` embedding lifecycle, stale-embedding invalidation on semantic edits, and bounded manual refresh (`max 5` per table).
- Implemented **Waste Discovery** & **Resource Discovery** (`/intelligence/discovery`), **Material Substitution** (`/intelligence/alternatives`), and **Smart Matching** (`/intelligence/matches`) with sparse `matches` persistence, `discovery_recommendations` privacy, keyword fallback when unindexed, and prefilled draft handoff (`/listings/new?fromRec=...`, `/requirements/new?fromRec=...`).
- Activated Intelligence navigation links, `/intelligence` proxy protection, and role-aware `/dashboard` quick actions.
- **Phase 5.1 resolution & hardening:** Diagnosed and resolved a stale Windows User `GEMINI_API_KEY` overriding `.env.local` in Next.js; upgraded provider error parsing, secret redaction, and HTTP 400 classification (`src/lib/ai/error-utils.ts`).
- Verified via `54/54` unit tests, `8/8` previously run live Gemini + Supabase integration checks, secret-leak scan (`0` leaks across `39` static files), production build (`26/26` routes), and **owner-performed browser verification confirming all Phase 5 AI features work**. See `docs/AI_ARCHITECTURE.md` for limitations, environment troubleshooting, and Phase 6 integration points.

## Phase 6 — Procurement Cost Calculator & Material Comparison (Completed — Verified in Phase 6.1)

- Extended deterministic procurement domain (`src/lib/domain/procurement.ts`) with `conventionalBenchmarkPricePerUsableUnit`, `estimatedProcessingLossInRequiredUnit`, `savingsPercentage`, and `findLowestCostEligibleId()`.
- Added strict Zod validation (`src/lib/validation/procurement.ts`).
- Implemented **True Procurement Cost Calculator** (`/procurement/calculator`) with Manual and Marketplace modes, optional owned requirement prefill, unit normalization, gross-quantity MOQ/stock eligibility checks, additional-cost labeling, and Recharts cost charts (zero AI calls).
- Implemented **Side-by-Side Material Comparison** (`/procurement/comparison`) comparing 1 baseline vs. up to 3 alternatives from manual entry, live listings, and saved AI recommendations (`material_substitution` / `resource_discovery`).
- Integrated links across marketplace details, AI alternatives, resource discovery, smart matches, navigation, proxy, and dashboard (ephemeral client state, zero DB changes, zero new dependencies).
- **Phase 6.1 hydration & HTML nesting fixes:** Replaced nested `<p>` tags inside `<AlertDescription>` (`calculator-client.tsx`) with `<span className="block ...">` (+ repo-wide static nesting regression test), and replaced `Math.random()` in `comparison-client.tsx` `emptyAlternative()` with deterministic `alt-${slotNum}` IDs + `nextIdRef`.
- Verified via `62/62` unit tests (`19` suites), `4/4` previously run live Supabase integration checks, secret scan (`0` leaks across `42` static files), production build (`28/28` routes), and **owner-performed manual verification confirming both calculator and comparison work correctly**.
- *Known V1 limitations:* Ephemeral browser state (no persistent calculation history table); listing selectors load the latest `60` active listings (direct `?listing=<id>` supported for any listing); Recharts bars render with `isAnimationActive={false}`.

## Phase 7 — Exchange Management & Impact Tracking (Completed & Accepted — V1 Features Complete)

- Reused all 6 deployed atomic PostgreSQL RPCs (`create_exchange_request`, `accept_exchange_request`, `reject_exchange_request`, `cancel_exchange_request`, `complete_exchange`, `update_buyer_exchange_benchmark`) and `impact_summary_by_unit` without adding database migrations or new dependencies.
- Completed procurement and RPC rounding parity audit (`ceil4` cross-unit rounding in `calculateProcurementCost()` matches `create_exchange_request`); aligned buyer-private benchmark labels to **"per usable `<listing.unit>`"**.
- Implemented authenticated routes: `/exchanges` (role-aware Incoming/Outgoing tabs, status filter, search, bounded pagination), `/exchanges/new` (live deterministic RPC-parity preview, distinct Material Purchase Value vs. Est. Landed Cost, optional buyer-private benchmark inputs), `/exchanges/[id]` (immutable snapshot, recorded timestamps, reservation state, `ConfirmDialog` lifecycle actions, buyer-only benchmark editor), and `/impact` (role-separated completed-only metrics, dimension-safe quantities, currency-separated values, buyer savings coverage, honest non-fabricated terminology, Recharts monthly exchange count chart).
- Integrated **Request exchange** links across `/marketplace/listings/[id]`, buyer Smart Matches, Procurement Cost Calculator, and eligible linked Material Comparison alternatives; enabled `/exchanges` and `/impact` in `proxy.ts`, sidebar navigation, and `/dashboard`.
- Verified via `npm run lint`, `npm run typecheck`, `npm test` (`68/68` automated tests across `22` suites), `npm run build` (`32/32` production routes compiled), secret scan (`0` leaks across `45` static files), `.select("*")` / `UI_PHASE_REFS` / HTML nesting audits (`0` violations), and `20/20` live remote Supabase integration tests (including concurrent inventory reservation, buyer-private benchmark isolation, and successful synthetic test-data cleanup).
- Accepted by the owner based on automated and live integration verification; exhaustive manual browser verification was explicitly waived due to hackathon time constraints. **Resyqle V1 feature implementation is complete.**

## Phase 8 — Polish, Verification & Deployment (Completed — Ready for Vercel Deployment)

- Upgraded public landing page (`/`) with all 9 judge-ready sections, exact Resyqle tagline and hero copy, `LandingAuthNav` client auth awareness, honest impact framing, and zero internal phase references.
- Added original `src/app/icon.svg` favicon (removed default `favicon.ico`), `src/app/opengraph-image.tsx` 1200×630 social preview, `metadataBase` + Open Graph / Twitter metadata in `src/app/layout.tsx`, and `src/app/robots.ts` disallowing private routes.
- Updated stale `/dashboard` copy and added direct **Manage exchanges** quick action card.
- Exported `maxDuration = 60` on `/intelligence/discovery`, `/intelligence/alternatives`, and `/intelligence/matches` so Vercel Serverless Functions accommodate the 45-second bounded AI deadline without needing `vercel.json`.
- Confirmed `SUPABASE_SERVICE_ROLE_KEY` / `createAdminClient()` is unused in ordinary runtime (can be omitted on Vercel).
- Created optional idempotent `supabase/demo_abs_scenario.sql` (not auto-executed), comprehensive [docs/DEMO_GUIDE.md](DEMO_GUIDE.md) (exact Vercel env vars, Supabase Auth redirect URLs, ABS demo script, 5–10 min smoke test), and judge-ready `README.md`.
- Verified via `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and all 6 security/hygiene audits (see `docs/DEVELOPMENT_PROGRESS.md`).
