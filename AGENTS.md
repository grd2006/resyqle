# AGENTS.md — Persistent Instructions for Coding Agents

## Project Identity

- **Official project name:** `Resyqle` (exact spelling and capitalization everywhere in UI, docs, metadata, and README)
- **Official tagline:** `Waste Trading. Connecting Resources. Empowering Businesses.`
- **npm package name:** `resyqle`
- **GitHub repository name:** `resyqle`
- Do not introduce alternative project names or taglines.

## Architecture & Engineering Rules

1. **Stack:** Next.js (App Router, Turbopack), React, TypeScript (`strict: true`), Tailwind CSS v4, shadcn/ui, Lucide React, Framer Motion, Supabase (PostgreSQL, Auth, Storage, pgvector), Google Gemini API (`@google/genai`), Zod, Recharts, npm, Vercel.
2. **Import alias:** Use `@/*` pointing to `./src/*`.
3. **Feature-oriented modular architecture:**
   - `src/app/` — routes, layouts, route handlers (thin layer; delegate business logic)
   - `src/components/ui/` — shadcn/ui primitives
   - `src/components/layout/` — shared layout shells
   - `src/components/shared/` — reusable cross-feature UI components (loading/empty/error states)
   - `src/features/<feature>/` — feature-specific components, hooks, actions, helpers
   - `src/server/services/` — server-only orchestration services
   - `src/lib/ai/` — shared Gemini & embeddings client (server-only)
   - `src/lib/supabase/` — Supabase browser/server/admin/storage clients
   - `src/lib/db/` — database query and repository layer
   - `src/lib/domain/` — deterministic business logic (unit conversion, quantity eligibility, cost calculation, inventory rules)
   - `src/lib/validation/` — shared Zod schemas
   - `src/types/` — shared TypeScript types
   - `src/config/` — non-secret configuration and branding constants
4. **No deprecated APIs:** Use `@google/genai` (never `@google/generative-ai`). Use `@supabase/ssr` for Next.js App Router auth and `src/proxy.ts` (never deprecated `middleware.ts`) in Next.js 16. Follow current Next.js 16 / React 19 / Tailwind CSS v4 conventions (read `node_modules/next/dist/docs/` if unsure about Next.js 16 APIs).
5. **Security & secrets:**
   - Never expose `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or any server-only secret to client components (`"use client"`) or `NEXT_PUBLIC_*` variables.
   - Never commit `.env`, `.env.local`, or real API keys. Keep `.env.example` updated with empty placeholder values only.
   - Validate all external inputs and structured AI outputs with Zod on the server.

## Domain Invariants (Must Never Be Violated)

1. **Mandatory quantity filtering (deterministic):** A supplier listing is eligible only when:
   `minimum_order_quantity <= required_quantity <= available_quantity`
   - Normalize compatible measurement units before comparison.
   - Never directly compare incompatible measurement dimensions without a reliable conversion.
   - Future estimated waste generation must **never** be treated as currently available stock.
   - Where usable material yield affects the gross purchase quantity required, apply quantity eligibility checks to that **gross purchase quantity**.
2. **Deterministic arithmetic:** Never rely on an LLM for quantity filtering, unit conversion, procurement cost calculations, yield math, or inventory updates.
3. **Single measurement unit per listing:** All quantity-related fields within a single listing share one measurement unit.
4. **Inventory integrity:** Prevent inventory over-allocation and negative available quantities using atomic/transactional database updates.
5. **Honest AI & data boundaries:**
   - AI recommendations are advisory only.
   - Clearly distinguish hypothetical AI-discovered applications from actual registered businesses and active marketplace requirements.
   - Never invent real suppliers, buyer requirements, material properties, or verified compatibility claims.
   - Do not fabricate environmental impact statistics or claim verified landfill diversion without supporting data.
   - All four AI pipelines (Waste Discovery, Resource Discovery, Material Substitution, Intelligent Matching) share unified infrastructure in `src/lib/ai/`.

## UI & UX Conventions

- Prioritize practical B2B SaaS usability over decorative effects.
- Use numeric textboxes for quantity, price, budget, distance, and other precise numeric inputs (**no sliders** for precise numeric inputs).
- Use a shared measurement unit selector for listing quantities.
- Use dropdowns for suitable categorical inputs and multiline textboxes for material/business descriptions.
- Waste descriptions use free-text with a suggested template covering original source material, generation process, composition, condition, treatments, and contamination where relevant.
- Provide accessible forms, consistent layouts, loading states, empty states, and error states.
- Do not finalize a detailed visual identity before the dedicated design phase.

## Excluded & Deferred Features

**Do NOT implement (excluded):**
- Structured material passports or category-specific material property forms
- Circular supply chain network discovery
- Market intelligence and demand analytics
- Dedicated AI confidence, evidence, or admin validation dashboards
- Integrated payment processing
- Blockchain or cryptocurrency functionality

**Do NOT implement yet (future improvements):**
- Recurring supply matching
- Material sample requests
- Multi-supplier procurement optimization

## Documentation & Workflow Discipline

- Update `docs/DEVELOPMENT_PROGRESS.md` at the end of each phase.
- Never mark unfinished functionality as implemented.
- Do not introduce unnecessary dependencies without documenting why.
- Do not create or publish a remote Git repository without explicit user approval.
- Before finishing changes, verify with `npm run typecheck`, `npm run lint`, and `npm run build` (and confirm dev server startup when relevant).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
