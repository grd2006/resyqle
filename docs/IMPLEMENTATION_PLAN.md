# Resyqle — Implementation Plan

- **Official Project Name:** Resyqle
- **Official Tagline:** Waste Trading. Connecting Resources. Empowering Businesses.

This phased plan tracks planned milestones from initialization to Vercel deployment. Detailed sub-tasks can be refined at the start of each phase.

## Phase 1 — Project Initialization (Current)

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

## Phase 3 — Authentication, Business Profiles & Deterministic Validation

- Implement authentication flows (sign up, sign in, sign out, protected routes).
- Implement business profile creation and editing (producer/buyer operational info separated across `businesses` and `business_private_details`).
- Complete remaining Zod validation schemas for profiles, listings, requirements, and exchanges (building on Phase 2 measurement unit and procurement calculator logic).
- Confirm generated `src/types/database.types.ts` integration and run remaining end-to-end invariant tests.

## Phase 4 — Core Two-Way Marketplace

- Waste producer manual listing CRUD with single shared measurement unit and suggested free-text description template.
- Resource buyer manual material requirement CRUD with procurement filters.
- Supply marketplace and reverse demand marketplace browse/filter views.
- Procurement cost calculator UI (numeric textboxes only, no sliders).
- Proper loading, empty, and error states.

## Phase 5 — Shared AI Infrastructure & Intelligence Pipelines

- Build unified server-only Gemini API and Gemini Embeddings wrapper in `src/lib/ai/` with Zod structured output validation.
- Generate and store embeddings in `pgvector` for listings and requirements.
- Implement **Waste Discovery Engine** with producer confirmation workflow and listing conversion.
- Implement **Resource Discovery Engine** based on buyer business activities.
- Implement **Material Substitution Engine** with side-by-side comparison and trade-off explanations.
- Implement **Intelligent Matching Engine** operating strictly after deterministic filtering.
- Clearly label hypothetical AI suggestions vs. actual registered businesses/requirements.

## Phase 6 — Exchange Management & Impact Tracking

- Implement exchange request, acceptance, rejection, cancellation, and completion lifecycle.
- Integrate atomic stock updates preventing over-allocation and negative available quantities.
- Implement impact tracking view (completed exchanges, exchanged quantities, producer revenue, estimated buyer savings) with no fabricated environmental claims.

## Phase 7 — Visual Identity, UX Polish & Verification

- Apply dedicated visual design phase across landing page, dashboards, and marketplace flows.
- Responsive, accessibility, security, and performance review.
- Verify no secrets leak to client bundles.

## Phase 8 — Deployment Readiness

- Configure environment variables on Vercel.
- Run production build verification and end-to-end smoke checks against deployed Supabase + Gemini configuration.
