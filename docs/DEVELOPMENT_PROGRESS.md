# Resyqle — Development Progress

- **Official Project Name:** Resyqle
- **Official Tagline:** Waste Trading. Connecting Resources. Empowering Businesses.

## Phase Status Summary

| Phase | Name | Status |
| --- | --- | --- |
| 1 | Project Initialization | Completed |
| 2 | Database Architecture and Supabase Integration | Completed (see Phase 2.1 Log) |
| 2.1 | Database Deployment and Verification | Completed |
| 3 | Authentication, Business Profiles & Deterministic Validation | Not Started |
| 4 | Core Two-Way Marketplace | Not Started |
| 5 | Shared AI Infrastructure & Intelligence Pipelines | Not Started |
| 6 | Exchange Management & Impact Tracking | Not Started |
| 7 | Visual Identity, UX Polish & Verification | Not Started |
| 8 | Deployment Readiness | Not Started |

## Phase 2.1 Log (2026-12-19)

### Completed & Deployed
- Audited all 9 migrations in `supabase/migrations/` and resolved security/privacy items prior to deployment:
  - Isolated buyer-private procurement benchmarks and estimated buyer savings into `public.buyer_exchange_benchmarks` (1:1 keyed by `exchange_request_id`, strictly buyer-only RLS, removed from shared `exchange_requests` and `exchanges`).
  - Replaced `complete_exchange(uuid, numeric, numeric)` with producer-only `complete_exchange(uuid)` (never accepts or returns buyer cost inputs) and added buyer-only `update_buyer_exchange_benchmark`.
  - Scoped both `UNION ALL` branches of `public.impact_summary_by_unit` with `public.is_business_member(...)` and joined `buyer_exchange_benchmarks` on the buyer branch only.
  - Added concurrency-safe `public.protect_last_business_owner()` trigger on `public.business_members` (locks parent `businesses` row `FOR UPDATE`, blocks removal/demotion of last owner, permits cascading delete of an entire business).
  - Applied column-level `SELECT` grants excluding `created_by` on `businesses`, `waste_listings`, and `buyer_requirements`, and excluding `conventional_baseline_price_per_unit` on `buyer_requirements` from `authenticated` direct queries.
  - Reset `app.allow_inventory_mutation` to `'false'` immediately after each protected listing write in `accept_exchange_request`, `cancel_exchange_request`, and `complete_exchange`.
  - Added `p_query_embedding IS NOT NULL` guard to `match_waste_listings_semantic` and `match_buyer_requirements_semantic`.
- Strengthened build-time server-only module protection by adding Next.js-native `import "server-only";` to `src/lib/env/server.ts`, `src/lib/supabase/server.ts`, and `src/lib/supabase/admin.ts` (zero new dependencies).
- Re-ran `npx supabase db push --remote --dry-run` and executed owner-approved `npx supabase db push --remote --yes` against linked project `Resyqle (xnxyystgpckdnhtedlbl)`. All 9 migrations applied cleanly on the first attempt and match `npx supabase migration list --remote`.
- Generated authoritative TypeScript database types (`src/types/database.types.ts`, 50,683 bytes, 1,496 lines, UTF-8 without BOM) via `npx supabase gen types typescript --linked --schema public`.
- Switched all 4 Supabase client utilities (`client.ts`, `server.ts`, `admin.ts`, `proxy.ts`) to `@/types/database.types` and removed `src/types/database.provisional.ts`.
- Verified live remote database via PostgREST OpenAPI root and a temporary scratch verification script using 3 distinct temporary Auth identities (`producer`, `buyer`, `bystander`) plus an anonymous client. All temporary accounts and records were cleanly removed afterward (`users=3`, `businesses_left=0`). Full demonstration `supabase/seed.sql` was **not** loaded.
- Updated `docs/ARCHITECTURE.md`, `docs/IMPLEMENTATION_PLAN.md`, `README.md`, and `docs/DEVELOPMENT_PROGRESS.md`.

### Live Verification Results (Executed Against Remote `xnxyystgpckdnhtedlbl`)
- Live RLS, privacy, last-owner, inventory concurrency, snapshot immutability, rollback, and `pgvector` semantic search suite: **11/11 PASS** (`0` failures):
  1. `ANON` denied on `profiles`, `businesses`, `waste_listings`, `buyer_requirements`, `exchanges`, `buyer_exchange_benchmarks`, and `accept_exchange_request`.
  2. `profiles` auto-created and isolated (`User A` cannot read/update `User B`).
  3. `create_business_with_owner` atomically creates business, owner membership, and `business_private_details`.
  4. `business_private_details` isolated from other businesses.
  5. Column-level `SELECT` denies `created_by` on `businesses`/`waste_listings`/`buyer_requirements`, denies `conventional_baseline_price_per_unit` on `buyer_requirements`, and denies `select('*')` on `businesses` (`42501`).
  6. `waste_listings` and `buyer_requirements` RLS (`active` visible, `draft` hidden, cross-tenant writes blocked, direct `reserved_quantity` insert/update blocked `42501`, linking `matches` to another business's draft blocked `42501`, `discovery_recommendations` private).
  7. Last-owner protection blocks single delete (`22023`), single demote (`22023`), and serializes concurrent dual owner removal (`1` succeeded, `1` blocked).
  8. Deterministic MOQ (`19.9999` rejected, `0.02 t == 20 kg` accepted), stock (`150 > 100` ignoring `500` estimated generation rejected), incompatible unit (`l` vs `kg` rejected), yield-adjusted gross quantity (`80/0.7 > 100` rejected), and direct `exchange_requests` deletion blocked (`42501`).
  9. Concurrent competing `accept_exchange_request` calls against `100 kg` (`60 kg` each) serialized (`1` succeeded, `1` blocked, `reserved=60`, `unreserved=40`); reducing `available_quantity` below `reserved_quantity` rejected; repeated `cancel_exchange_request` rejected (`22023`) without double-release.
  10. Snapshot immutability (post-accept price `$2 -> $99` ignored on completion; `total_material_value = 120`); repeated `complete_exchange` rejected (`22023`) without double-deduction (`100 -> 40`); buyer benchmark privacy verified (producer gets `0` rows from `buyer_exchange_benchmarks`, rejected `42501` calling `update_buyer_exchange_benchmark`; buyer sees `300` baseline / `160` savings and recomputes `150` after transport update; `impact_summary_by_unit` returns only caller's role row with `null` savings for producer, `0` rows for bystander).
  11. `pgvector` semantic search using clearly labeled temporary unit test vectors (`phase2-1-test-vector-only`, not Gemini embeddings): matches exact model, excludes mismatched model and drafts, enforces deterministic MOQ/stock and unit compatibility filters, and returns `0` rows for `NULL` query vector.
- `npm run lint`: Passed (`exit 0`, 0 warnings).
- `npm run typecheck`: Passed (`exit 0`).
- `npm test`: Passed (`17/17` tests, 4 suites, `exit 0`).
- `npm run build`: Passed (`exit 0`, Turbopack `1.5s`, `ƒ Proxy (Middleware)` active).
- Client bundle secret-leak scan (`.next/static`): `0` leaks found.

### Known Notes / Remaining Before Later Phases
- Remote HNSW index definitions and table/constraint catalog entries were verified via the deployed migrations and generated types (`src/types/database.types.ts`); direct `pg_indexes` / `pg_policies` inspection via `psql` was not run because no `psql` binary or raw DB password was used.
- Full synthetic demonstration dataset (`supabase/seed.sql`) has intentionally not been loaded.
- Gemini API model/embedding availability checks remain deferred to Phase 5.
- Minor Node 24 warning `[MODULE_TYPELESS_PACKAGE_JSON]` on `npm test` remains harmless.
- No Git commit or push has been made pending owner approval.

## Phase 2 Log (2026-12-19)

### Completed (Local Implementation & Verification)
- Verified `.env.local` variable shapes and safe read-only Supabase Auth/REST reachability (`HTTP 200` on both endpoints) without exposing credentials. Confirmed remote project currently has only default `/` and `/rpc/rls_auto_enable` paths.
- Updated `.env.example` with empty/default placeholders for `GEMINI_EMBEDDING_DIMENSIONS=768` and `GEMINI_FALLBACK_MODEL`.
- Implemented split typed environment validation:
  - `src/lib/env/public.ts` — validates base `NEXT_PUBLIC_SUPABASE_URL` (rejecting `/rest/v1`, query strings, hashes).
  - `src/lib/env/server.ts` — runtime server-only guard separating `getSupabaseAdminEnv()` from optional `getGeminiEnv()`.
- Implemented Supabase client architecture using `@supabase/ssr` v0.12.7 and `@supabase/supabase-js` v2.120.1:
  - `src/lib/supabase/client.ts` (browser client)
  - `src/lib/supabase/server.ts` (cookie-aware request-scoped server client using async `cookies()`)
  - `src/lib/supabase/admin.ts` (server-only privileged client, no session persistence/refresh)
  - `src/lib/supabase/proxy.ts` + `src/proxy.ts` (Next.js 16 Proxy refreshing sessions via `getClaims()` and forwarding cache-control headers)
- Created provisional schema-aligned types in `src/types/database.provisional.ts` (explicitly marked NOT generated by Supabase CLI).
- Authored 9 reproducible SQL migrations under `supabase/migrations/` and `supabase/config.toml`:
  1. `20261219000100_extensions_and_types.sql` — `extensions` schema, `vector` (`pgvector`), `pgcrypto`, `set_updated_at()`, shared enums.
  2. `20261219000200_identity_and_businesses.sql` — `profiles`, `businesses`, `business_private_details`, `business_members`, `handle_new_user()` trigger.
  3. `20261219000300_material_knowledge.sql` — `materials`, `material_applications`, `material_substitutions` with `vector(768)` and model metadata checks.
  4. `20261219000400_marketplace.sql` — `waste_listings` (with `unreserved_quantity` generated column), `buyer_requirements`, `vector(768)`.
  5. `20261219000500_recommendations_and_matching.sql` — `discovery_recommendations`, sparse `matches`.
  6. `20261219000600_exchanges_and_inventory.sql` — `exchange_requests`, `inventory_reservations`, `exchanges` (`ON DELETE RESTRICT` history protection).
  7. `20261219000700_functions_and_triggers.sql` — deterministic unit SQL helpers, non-recursive auth helpers, protected inventory triggers, `create_business_with_owner`, atomic exchange lifecycle RPCs (`FOR UPDATE`), `SECURITY INVOKER` semantic search RPCs, `impact_summary_by_unit` view.
  8. `20261219000800_indexes.sql` — B-tree, partial active indexes, and partial HNSW `vector_cosine_ops` indexes.
  9. `20261219000900_grants_and_rls.sql` — `REVOKE ALL` baseline, zero `anon` grants, explicit least-privilege grants, RLS enabled on all 14 tables, non-recursive policies.
- Implemented deterministic measurement unit system (`src/lib/domain/units.ts`), procurement cost calculator domain logic (`src/lib/domain/procurement.ts`), shared Zod validation schemas (`src/lib/validation/database.ts`), and 17 Node built-in unit tests (`src/lib/domain/__tests__/units.test.ts`).
- Enabled `"allowImportingTsExtensions": true` in `tsconfig.json` and added `"test"` script in `package.json` for zero-dependency Node 24 test execution.
- Authored idempotent, explicitly fictional synthetic seed data in `supabase/seed.sql` (`is_synthetic = true`, no real companies/contacts, no hardcoded auth passwords, no fake embeddings).
- Updated `docs/ARCHITECTURE.md` (with Mermaid ER diagram), `docs/IMPLEMENTATION_PLAN.md`, `README.md`, and `AGENTS.md`.

### Verification Results
- `npm run typecheck`: Passed (exit code `0`).
- `npm run lint`: Passed (exit code `0`, 0 warnings).
- `npm test`: Passed (17/17 tests, 4 suites, 0 failures).
- `npm run build`: Passed (exit code `0`; Turbopack compiled in 3.4s; `ƒ Proxy (Middleware)` active).
- Client bundle secret scan (`.next/static`, 22 files): `0` leaks found for `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` names or values.
- `supabaseBaseUrlSchema` sanity test: Validated base URL accepted, `/rest/v1` and query strings rejected, trailing slash normalized.
- Git check: `.env.local` ignored by `.gitignore`; no commits or pushes created.
- **Note:** Git repository is now initialized on `main` tracking `origin/main` (updating the Phase 1 note). Disk space at Phase 2 check: `C:` 16.73 GB free, `D:` 4.57 GB free, `F:` 670.58 GB free.

### Pending / Not Yet Executed (Requires Project Owner Action)
- Applying the 9 SQL migrations to the remote Supabase project (Supabase CLI is not installed and no DB password/access token is configured).
- Generating authoritative `src/types/database.types.ts` via `supabase gen types typescript` and replacing `src/types/database.provisional.ts` imports.
- Optionally loading `supabase/seed.sql` into the development project.
- Live PostgreSQL execution tests: multi-user RLS authorization checks, concurrent competing exchange requests (`FOR UPDATE`), repeated completion/cancellation idempotency, and HNSW vector queries.
- Gemini API model/embedding availability checks remain intentionally deferred until Phase 5.

## Phase 1 Log (2026-12-19)

### Completed
- Inspected empty workspace `d:\Resyqle` (Node `v24.19.0`, npm `11.17.0`, Git `2.45.2`).
- Scaffolded Next.js App Router (`16.5.3`), React (`19.3.1`), TypeScript (`strict: true`), Tailwind CSS (`4.3.3` with `@tailwindcss/turbopack`), ESLint (`10`), `src/`, and `@/*` import alias with npm package name `resyqle`.
- Installed core dependencies: `@supabase/supabase-js`, `@supabase/ssr`, `@google/genai`, `zod`, `framer-motion`, `lucide-react`, `recharts` (`npm audit`: 0 vulnerabilities).
- Initialized `shadcn/ui` (`base-nova`, neutral base color, CSS variables) creating `components.json`, `src/lib/utils.ts`, and `src/components/ui/button.tsx`.
- Fixed `src/app/globals.css` `--font-sans` mapping to `var(--font-geist-sans)` so the loaded Geist font resolves correctly.
- Established feature-oriented modular folder structure under `src/` (`components`, `config`, `features`, `lib`, `server`, `types`).
- Created documentation under `docs/`: `PROJECT_SPECIFICATION.md`, `ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md`, and `DEVELOPMENT_PROGRESS.md`.
- Created `AGENTS.md` (with persistent project rules; retained auto-generated Next.js 16 agent rules blocks added by `next dev`).
- Created `README.md` and `.env.example` (empty placeholder values only).
- Updated `.gitignore` to ignore all real `.env*` files while tracking `.env.example`.
- Created `src/config/site.ts` and updated `src/app/layout.tsx` metadata and `src/app/page.tsx` with a minimal temporary homepage displaying **Resyqle** and the exact official tagline.
- Added `"typecheck": "next typegen && tsc --noEmit"` script to `package.json`.
- Cleaned up temporary `.cache-tmp` directory after verification.

### Verification Results
- `npm run typecheck`: Passed (exit code `0`) after updating script to run `next typegen && tsc --noEmit`.
- `npm run lint`: Passed (exit code `0`).
- `npm run build`: Passed (exit code `0`; static routes `/` and `/_not-found` prerendered).
- `next dev` (Turbopack): Initial run panicked once on Windows with a Rust memory-allocation error while writing `AGENTS.md` / compiling `/`. After clearing `.next/dev`, retry passed cleanly with HTTP `200`, rendering both `Resyqle` and `Waste Trading. Connecting Resources. Empowering Businesses.`.

### Environment & Unresolved Issues
- **Disk space warning:** Host drive `C:` had `0 GB` free during Phase 1 (`C:\Users\garvi\AppData\Local\npm-cache` triggered `ENOSPC` on initial install). Commands used a temporary cache/temp directory on `D:` (`23.6 GB` free), which was removed afterward. Freeing space on `C:` (or configuring npm cache to `D:`/`F:`) is recommended before future installs.
- **Git repository:** `d:\Resyqle` is not yet initialized as a Git repository (`git init` was not run automatically, and no remote repository was created).
- **npm `allow-scripts` warning:** `protobufjs@7.6.6` (transitive dependency) has a postinstall script not covered by npm allow-scripts; build and runtime checks passed without it.
- **Transient Turbopack dev panic:** Documented above; monitor in subsequent phases when running `npm run dev`.

### Not Yet Implemented (Out of Scope for Phase 1)
- Authentication and Supabase integration code.
- Database migrations and `pgvector` schema.
- Deterministic domain calculation logic and unit conversion.
- AI discovery, substitution, and matching pipelines.
- Marketplace, exchange management, procurement cost calculator, and impact tracking.
- Final landing page and dashboard visual design.
