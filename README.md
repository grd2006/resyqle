# Resyqle

**Waste Trading. Connecting Resources. Empowering Businesses.**

Resyqle is an AI-powered B2B circular resource intelligence and exchange platform that helps businesses discover, evaluate, and exchange industrial waste as valuable secondary resources.

- **Live Deployment:** `[TBD — Add Vercel production URL after deployment]`
- **Demo Video:** `[TBD — Add demo video URL after recording]`
- **Deployment Status:** Feature-complete V1; Phase 8 polish and deployment readiness completed (see [docs/DEVELOPMENT_PROGRESS.md](docs/DEVELOPMENT_PROGRESS.md) and [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md)).

---

## Problem Statement

Businesses routinely generate manufacturing offcuts, regrind, and industrial by-products that still have commercial value—yet most never become secondary inputs for another company:

- Producers struggle to recognize overlooked waste streams, identify potential industrial applications, and find active buyers.
- Buyers face fragmented outreach when trying to locate reliable secondary materials that fit real specification and volume needs.
- A low listed waste price often masks the true landed cost once usable yield loss, freight, and processing expenses are included.

## Solution Overview

Resyqle connects waste **producers** and resource **buyers** through a unified, single-account B2B workspace that pairs **advisory AI intelligence** with **deterministic commercial and database controls**:

- **AI handles discovery and exploration:** surfacing overlooked waste streams, candidate secondary inputs, substitution trade-offs, and semantic similarity.
- **Deterministic code and PostgreSQL handle truth:** unit conversion, strict MOQ and unreserved-stock eligibility, yield-adjusted landed cost math, atomic inventory reservations, immutable exchange snapshots, and row-level privacy isolation.

---

## Implemented Features

- **Authentication & Business Onboarding:** Email/password auth via Supabase SSR (`@supabase/ssr`), verification and password recovery callbacks, role selection (**Producer**, **Buyer**, or **Both**), and public/private profile separation.
- **Two-Way Circular Marketplace:** Supply listings (`/listings`, `/marketplace?view=supply`) and reverse buyer demand (`/requirements`, `/marketplace?view=demand`) with single shared measurement units, controlled URL-synchronized filters, cross-unit normalization, and bounded pagination.
- **AI Waste Discovery & Resource Discovery (`/intelligence/discovery`):** Suggests potentially overlooked industrial by-products or candidate secondary resources using private business operational context, requiring explicit confirmation before creating draft listings or requirements.
- **Material Substitution (`/intelligence/alternatives`):** Explores alternative materials with benefits, limitations, processing needs, and sourcing trade-offs alongside live marketplace checks.
- **Semantic Smart Matching (`/intelligence/matches`):** Pairs listings and buyer requirements using 768-dimensional `pgvector` cosine similarity (`gemini-embedding-2`) strictly **after** deterministic eligibility filters (with clearly labeled keyword fallback when unindexed).
- **True Procurement Cost Calculator (`/procurement/calculator`):** Calculates usable-to-gross quantity, material purchase cost, freight, processing, effective cost per usable unit, and optional savings vs. a buyer-private conventional benchmark (negative savings shown explicitly as additional cost).
- **Side-by-Side Material Comparison (`/procurement/comparison`):** Evaluates one baseline material against up to three alternatives from manual entries, live listings, or saved AI recommendations.
- **Atomic Exchange Management (`/exchanges`):** Request, accept, reject, cancel, and complete lifecycle powered by PostgreSQL `FOR UPDATE` RPCs, active inventory reservations, immutable price snapshots, and auto-fulfillment when unreserved stock reaches zero.
- **Impact Tracking (`/impact`):** Role-separated summaries built strictly from completed exchanges, dimension-grouped quantities, currency-separated values, and buyer savings coverage—with **no fabricated CO2, landfill-diversion, water, or energy claims**.

---

## Producer & Buyer Workflows

- **Producers:** Add private operational context → run AI Waste Discovery or create manual listings (available stock, MOQ, shared unit, price, free-text description) → inspect buyer demand and Smart Matches → accept, reject, cancel, or complete exchange requests → review completed outgoing volumes and transaction value.
- **Buyers:** Post active procurement requirements → run AI Resource Discovery / Material Substitution / Smart Matches → verify gross-quantity eligibility → model landed cost and compare alternatives → submit exchange requests with optional private conventional benchmarks → review completed incoming volumes and private estimated savings.

---

## Architecture & Safeguards

```text
Next.js 16 App Router (Server Components + Server Actions + proxy.ts)
 ├── src/lib/domain/        Pure deterministic math (units, eligibility, procurement)
 ├── src/lib/validation/    Shared Zod schemas & safe RPC error mapping
 ├── src/lib/ai/            Server-only Gemini & embedding client (lazy init, retries, fallback)
 ├── src/server/services/   Embedding lifecycle & semantic + deterministic matching
 ├── src/lib/db/            Explicit-column RLS-enforced repositories (zero select("*"))
 └── Supabase PostgreSQL    15 tables · 1 security_invoker view · 15 RPCs · pgvector(768)
```

- **Deterministic Quantity Eligibility:** A listing qualifies only when `minimum_order_quantity <= gross_required_quantity <= unreserved_quantity`. Compatible units normalize automatically (`kg` ↔ `t`, `g`, `lb`, etc.); incompatible dimensions (mass vs. volume vs. count) are rejected. Future estimated generation is **never** counted as available stock.
- **Atomic Inventory & Exchange RPCs:** `create_exchange_request`, `accept_exchange_request`, `reject_exchange_request`, `cancel_exchange_request`, `complete_exchange`, and `update_buyer_exchange_benchmark` run inside transactional `SECURITY DEFINER` PostgreSQL functions with row locking (`FOR UPDATE`) and protected inventory triggers.
- **Buyer-Private Benchmark Isolation:** Conventional baseline prices, actual freight/processing costs, and estimated buyer savings live in `buyer_exchange_benchmarks` (1:1 keyed, strictly buyer-only RLS). Producers receive `NULL` for savings in `impact_summary_by_unit` and cannot query buyer benchmark columns.
- **Honest AI Boundaries:** All AI recommendations are advisory, validated strictly with Zod, clearly separated from live registered businesses, and never auto-publish listings or perform commercial arithmetic.
- **Honest Impact Methodology:** Completed exchanges only; producer outgoing and buyer incoming totals are strictly separated to avoid double-counting for dual-role businesses; incompatible units and currencies are never added together; missing benchmarks stay `null` (not `0`).

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack, `cacheComponents: true`) |
| UI & Styling | React 19, TypeScript (`strict: true`), Tailwind CSS v4, shadcn/ui, Lucide React, Framer Motion, Recharts |
| Backend & Data | Supabase (PostgreSQL, Auth, Storage, `pgvector` 768-dim HNSW) |
| AI & Embeddings | Google Gemini API (`@google/genai` 3.12.0), `gemini-helium`, `gemini-4-hydrogen`, `gemini-embedding-2` |
| Validation | Zod v4 |
| Deployment | Vercel |

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase and Gemini values in `.env.local` (never commit `.env.local`).
3. **Run the development server:**
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

### Environment Variable Names (Placeholders Only)

| Variable | Exposure | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | e.g. `http://localhost:3000` or your deployed Vercel origin |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Base project URL (not `/rest/v1`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Publishable/anon key (RLS enforced) |
| `GEMINI_API_KEY` | Server-only | Required for AI discovery, substitution, and embeddings |
| `GEMINI_MODEL` | Server-only | Primary generation model (`gemini-helium`) |
| `GEMINI_FALLBACK_MODEL` | Server-only | Fallback generation model (`gemini-4-hydrogen`) |
| `GEMINI_EMBEDDING_MODEL` | Server-only | Embedding model (`gemini-embedding-2`) |
| `GEMINI_EMBEDDING_DIMENSIONS` | Server-only | `768` (matches deployed `vector(768)` schema) |
| `SUPABASE_SERVICE_ROLE_KEY` | Local admin only | **Not required** on Vercel for ordinary production runtime |

For full Vercel deployment steps, Supabase Auth redirect URLs, optional synthetic demo SQL, the recommended **Recycled ABS plastic regrind** demo script, and the 5–10 minute smoke test checklist, see [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md).

---

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Build for production
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm run typecheck` — Generate Next.js route types and run `tsc --noEmit`
- `npm test` — Run Node built-in unit tests

---

## Documentation

- [Project Specification](docs/PROJECT_SPECIFICATION.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Architecture](docs/ARCHITECTURE.md)
- [AI Architecture](docs/AI_ARCHITECTURE.md)
- [Deployment & Demo Guide](docs/DEMO_GUIDE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Development Progress](docs/DEVELOPMENT_PROGRESS.md)
- [Agent Instructions](AGENTS.md)

---

## Known V1 Limitations

- Supply marketplace post-filtering fetches up to `100` candidate rows before in-memory cross-unit/industry filtering; Buyer Demand scans up to `5,000` active matching rows in deterministic batches with an explicit truncation notice.
- Calculator and comparison edits are intentionally ephemeral browser state (no saved worksheet history table).
- Listing dropdowns in calculator/comparison load the latest `60` active listings (any listing can still be opened directly via `?listing=<uuid>`).
- AI rate throttling is best-effort per-instance in-memory limiting (resets across serverless cold starts).
- Concurrent simultaneous onboarding requests from the exact same unonboarded user are unguarded at the DB level because multi-business memberships are permitted.
- Synthetic demo fixtures (`supabase/seed.sql`, `supabase/demo_abs_scenario.sql`) are **not** loaded automatically into the remote database.
