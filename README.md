# Resyqle

**Waste Trading. Connecting Resources. Empowering Businesses.**

Resyqle is an AI-powered B2B circular resource intelligence and exchange platform that connects businesses generating waste with businesses that can utilize that waste as a resource.

> **Status:** Phase 5 & Phase 5.1 Complete — AI Intelligence Engine implemented and owner-verified (shared Gemini & embedding infrastructure, Waste Discovery, Resource Discovery, Material Substitution, Semantic Smart Matching with deterministic eligibility, sanitized diagnostics, and Intelligence UI — see [docs/AI_ARCHITECTURE.md](docs/AI_ARCHITECTURE.md) and [docs/DEVELOPMENT_PROGRESS.md](docs/DEVELOPMENT_PROGRESS.md)). Phase 6 (procurement calculator UI & material comparison UI) is **ready to begin**; Phase 7 (exchange workflows & impact tracking) is **not yet implemented**.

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
- [AI Architecture](docs/AI_ARCHITECTURE.md)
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
