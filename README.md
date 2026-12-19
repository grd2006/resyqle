# Resyqle

**Waste Trading. Connecting Resources. Empowering Businesses.**

Resyqle is an AI-powered B2B circular resource intelligence and exchange platform that connects businesses generating waste with businesses that can utilize that waste as a resource.

> **Status:** Phase 3 & Phase 3.1 **Completed** — Visual Design System (`Premium Sustainable SaaS`), custom scrollbars, Authentication, 4-Step Business Onboarding, Application Shell, Dashboard & Profile Management verified (see [docs/DEVELOPMENT_PROGRESS.md](docs/DEVELOPMENT_PROGRESS.md) and [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)). **Phase 4 (Core Two-Way Marketplace) is ready to begin.** Marketplace listings/requirements, AI pipelines, procurement calculator, and exchange UI are **not yet implemented**.

## Technology Stack

- **Framework:** Next.js (App Router), React, TypeScript (strict mode)
- **Styling & UI:** Tailwind CSS, shadcn/ui, Lucide React, Framer Motion, Recharts
- **Backend & Data:** Supabase (PostgreSQL, Auth, Storage, pgvector)
- **AI:** Google Gemini API (`@google/genai`), Gemini Embeddings
- **Validation:** Zod
- **Deployment:** Vercel

## Documentation

- [Project Specification](docs/PROJECT_SPECIFICATION.md)
- [Design System](docs/DESIGN_SYSTEM.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [Development Progress](docs/DEVELOPMENT_PROGRESS.md)
- [Agent Instructions](AGENTS.md)

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment variable placeholders:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase and Google Gemini credentials in `.env.local` when required in later phases.
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — Start the development server
- `npm run build` — Build for production
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint
- `npm run typecheck` — Generate Next.js route types and run TypeScript type checking (`next typegen && tsc --noEmit`)
- `npm test` — Run Node built-in unit tests for deterministic domain utilities
