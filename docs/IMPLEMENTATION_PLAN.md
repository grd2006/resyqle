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

## Phase 2 — Database Schema, Supabase Setup & Authentication

- Configure Supabase client/server/admin/storage helpers in `src/lib/supabase/`.
- Enable `pgvector` and author SQL migrations for profiles, listings, requirements, AI discovery confirmations, exchanges, and embeddings.
- Configure Row-Level Security (RLS) policies and atomic inventory update functions.
- Implement authentication flows (sign up, sign in, sign out, protected routes).
- Implement business profile creation and editing (producer/buyer operational info).

## Phase 3 — Deterministic Domain Engine & Validation

- Define shared measurement units and dimension-safe conversion tables.
- Implement deterministic quantity eligibility checks (`minimum_order_quantity <= required_quantity <= available_quantity`, using gross purchase quantity when yield applies, excluding future generation estimates).
- Implement deterministic procurement cost calculator (usable qty, gross qty, price, transport, processing, yield, effective cost/usable unit, savings vs. conventional procurement).
- Define shared Zod validation schemas for profiles, listings, requirements, exchanges, and calculator inputs.
- Add automated unit tests for domain invariants.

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
