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

## 4. Planned Data & Security Boundaries (Not Yet Implemented)

- **Supabase Auth (`@supabase/ssr`):** Session-aware server components, route handlers, and middleware/proxy.
- **Row-Level Security (RLS):** Enforce tenant ownership for profiles, listings, requirements, and exchange actions at the PostgreSQL layer.
- **pgvector:** Store Gemini embeddings for semantic candidate retrieval prior to deterministic filtering and AI advisory ranking.
- **Atomic inventory transactions:** Execute exchange acceptance/cancellation/completion stock changes inside PostgreSQL functions/transactions to prevent race conditions, over-allocation, and negative stock.

## 5. Planned AI Pipeline Architecture (Not Yet Implemented)

```text
User / Business Context
        │
        ▼
Server Service (src/server/services/)
        │
        ├─► Deterministic Domain Filter (src/lib/domain/)  [units, MOQ <= gross_qty <= available]
        ├─► pgvector Candidate Retrieval (src/lib/db/)      [real registered records only]
        └─► Shared Gemini Layer (src/lib/ai/)               [structured output + Zod validation]
                ├── Waste Discovery Engine
                ├── Resource Discovery Engine
                ├── Material Substitution Engine
                └── Intelligent Matching Engine
```

## 6. Architectural Decisions Log

| Decision | Rationale |
| --- | --- |
| Use `@google/genai` instead of `@google/generative-ai` | Official current Google Gemini SDK; avoids deprecated library. |
| Include `@supabase/ssr` alongside `@supabase/supabase-js` | Required standard for cookie-based Supabase Auth in Next.js App Router. |
| Use `resyqle` as npm package name while workspace folder is `Resyqle` | npm requires lowercase package names; project branding remains `Resyqle`. |
| Keep `.env.example` tracked while ignoring all other `.env*` files | Allows safe onboarding without risking secret leaks. |
| Redirect npm/temp caches to `D:` during local installs | Host `C:` drive had 0 GB free during Phase 1 initialization; temporary cache directory is removed after verification. |
| Retain `src/config/site.ts` as single branding source of truth | Guarantees exact `Resyqle` name and tagline consistency across metadata and UI. |
