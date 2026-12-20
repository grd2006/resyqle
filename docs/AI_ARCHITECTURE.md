# Resyqle — AI Architecture (Phase 5)

- **Official Project Name:** Resyqle
- **Official Tagline:** Waste Trading. Connecting Resources. Empowering Businesses.

## 1. Verified Model Configuration

Verified via live Gemini Developer API smoke tests in Phase 5.0 (`@google/genai` `3.12.0`):

| Role | Environment Variable | Configured Value | Notes |
| --- | --- | --- | --- |
| Primary generation | `GEMINI_MODEL` | `gemini-helium` | Thinking model; requires `thinkingConfig: { thinkingLevel: "LOW" }` and `maxOutputTokens` budget covering thinking + JSON output (`3584` used in Phase 5). |
| Fallback generation | `GEMINI_FALLBACK_MODEL` | `gemini-4-hydrogen` | Verified live (`~3.2 s`). Superseded by `gemini-helium` per docs; long-term distinct-lineage fallback benchmarking (e.g., `gemini-3.5-flash-lite`) remains optional. |
| Embeddings | `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-2` | Auto-normalized MRL embeddings; legacy `taskType` is not used. |
| Dimensions | `GEMINI_EMBEDDING_DIMENSIONS` | `768` | Matches deployed `extensions.vector(768)` columns and HNSW cosine indexes. |

## 2. Shared Server-Only AI Layer (`src/lib/ai/`)

All provider access is strictly server-only (`import "server-only"`) and lazily initialized via `getGeminiEnv()` so missing credentials never break builds, startup, authentication, or manual marketplace browsing:

- **`config.ts`** — Lazy `GoogleGenAI` client, model normalization (`models/` stripped), dimension compatibility check (`768`), timeout/retry constants, and best-effort per-user sliding-window throttle (`10 req / 60 s` per instance — **not** a durable distributed rate limiter).
- **`error-utils.ts`** — Pure, testable Gemini error JSON parser (`error.code`, `error.status`, `error.message`, `details[].reason`), secret/header/URL redactor, and classifier distinguishing credential errors (`API_KEY_INVALID` / `API_KEY_EXPIRED` / `API_KEY_SERVICE_BLOCKED` / `401` / `403` / `UNAUTHENTICATED` / `PERMISSION_DENIED` → `auth`) from HTTP 400 request/schema/precondition errors (`INVALID_ARGUMENT` / `FAILED_PRECONDITION` → `bad_request`).
- **`errors.ts`** — Typed `AiServiceError` wrapping sanitized provider `details`, `Retry-After` parsing, safe user-facing messages, and `logSanitizedAiError()` for server-only structured logging (raw provider errors are never sent to the browser).
- **`generate.ts`** — `generateStructuredJson<T>()` with SDK `responseMimeType: "application/json"` + `responseSchema`, `thinkingLevel: "LOW"` (never deprecated `thinkingBudget`), `finishReason` inspection (`STOP` required), strict `JSON.parse` + Zod validation, `22 s` per-attempt timeout, `45 s` overall deadline, bounded transient retries with exponential backoff + jitter, single fallback to `GEMINI_FALLBACK_MODEL`, and at most 1 controlled repair retry for invalid structured output. Fails fast on `auth`, `bad_request`, `not_configured`, and daily `quota_exhausted`.
- **`schemas.ts`** — Pure Zod input/output schemas (importable by Node unit tests without `server-only`), requiring explicit acceptance of the external AI processing notice and bounding every array and string length.
- **`prompts.ts`** — Prompt-injection-resistant prompts separating `systemInstruction` from delimited untrusted blocks (`<business_context>`, `<buyer_context>`, `<substitution_request>`). Strips `<`/`>` inside user text and explicitly instructs the model never to invent stock, MOQ, prices, suppliers, buyers, certifications, or numerical property guarantees.
- **`embeddings.ts`** & **`embed-client.ts`** — Deterministic document/query text builders using verified `gemini-embedding-2` prefixes:
  - Document: `title: {title} | text: {structured summary}`
  - Query: `task: search result | query: {search text}`
  - Strict validation: exact `768` dimensions, all finite numbers, positive L2 norm (never truncates or pads). `10 s` per-attempt timeout with 1 transient retry.

## 3. Four AI Intelligence Pipelines

1. **Producer AI Waste Discovery (`/intelligence/discovery?mode=waste`):**
   - Prefills editable context from business profile (`industry`, `business_type`, `description`) and private operational fields (`raw_materials_used`, `operational_processes`).
   - Generates `3–6` hypothetical waste-stream suggestions persisted in `discovery_recommendations` (`recommendation_type = 'waste_discovery'`, `is_hypothetical = true`, `status = 'pending'`).
   - Confirmation workflow: `Yes, we generate this` (`status = 'confirmed'`) unlocks `/listings/new?fromRec=<id>` (always `status = 'draft'`, never auto-published); `Unsure` reveals an on-site verification checklist; `Not generated` dismisses (`status = 'dismissed'`).
   - Separately displays **actual published buyer requirements** retrieved from PostgreSQL (never conflated with AI-suggested hypothetical industries).
2. **Buyer AI Resource Discovery (`/intelligence/discovery?mode=resources`):**
   - Accepts custom application context or prefills from an owned buyer requirement.
   - Generates `3–6` candidate secondary materials persisted in `discovery_recommendations` (`resource_discovery`), highlighting processing requirements, compatibility limitations, testing, and safety.
   - Pairs candidates with actual published cross-business waste listings (strict MOQ/stock/unit/price checks when quantity is specified; otherwise labeled `Needs quantity verification`) and supports `/requirements/new?fromRec=<id>` draft creation.
3. **Material Substitution (`/intelligence/alternatives`):**
   - Buyer-only functional substitution from manual input, an owned requirement, or a visible reference listing.
   - Generates `3–5` alternatives persisted in `discovery_recommendations` (`material_substitution`) with similarities, differences, suitable/unsuitable applications, processing, trade-offs, testing requirements, waste-sourceability flag, and safety-critical notice.
   - Retrieves real matching published waste listings and supports prefilled requirement draft creation. Prepares clean data structures for Phase 6 comparison and cost calculator.
4. **Semantic Smart Matching (`/intelligence/matches`):**
   - **Buyer-to-Producer:** Calls `match_waste_listings_semantic` (`p_limit: 50`) when indexed listings exist and re-validates `checkQuantityEligibility()`, currency/price caps, `is_published`, and own-business exclusion in code.
   - **Producer-to-Buyer:** Calls `match_buyer_requirements_semantic` (`p_limit: 100`, max allowed by RPC) and strictly enforces unit compatibility, MOQ, and unreserved stock in code (since the reverse RPC does not check quantity eligibility).
   - Persists eligible cross-business pairs sparsely into `public.matches` (`upsert` on `(listing_id, requirement_id)`).
   - Gracefully falls back to clearly labeled **Keyword & Category Fallback** (`match_source = 'deterministic'`) when embeddings or AI services are unavailable. Never presents raw cosine similarity as a calibrated probability.

## 4. Embedding Lifecycle & Concurrency Protection (`src/server/services/embeddings.ts`)

- Listing and requirement edits compare semantic text (`hasListingSemanticChange` / `hasRequirementSemanticChange`). Stock-only and price-only edits **do not** regenerate embeddings.
- Semantic changes atomically clear stale metadata (`embedding`, `embedding_model`, `embedding_updated_at` → `NULL`).
- Best-effort `syncListingEmbedding` / `syncRequirementEmbedding` runs on active create or semantic edit without failing manual CRUD if Gemini is unavailable.
- Writes use an optimistic `.eq("updated_at", snapshotUpdatedAt)` guard so a slower embedding call cannot overwrite a newer record edit.
- Bounded explicit refresh (`refreshBusinessEmbeddingsAction`, max `5` listings + `5` requirements per click) lets businesses index previously unindexed active records without external queues or uncontrolled backfills.

## 5. Privacy & Authorization Boundaries

- Every AI Server Action verifies authentication, business membership, capability (`is_producer` / `is_buyer`), and record ownership/visibility using the ordinary authenticated Supabase client (RLS enforced).
- Never sent to Gemini: API keys, DB credentials, auth tokens, personal emails, private contact details, private street addresses, or buyer-private `conventional_baseline_price_per_unit`.
- External AI processing notice checkbox must be explicitly checked before generation.
- Remember from Phase 5.0 docs: Gemini API Free Tier inputs/outputs may be used by Google to improve its products; users are warned not to submit confidential or proprietary details.

## 6. Known Limitations

- **In-memory rate limiting:** `assertUserAiRateLimit` resets on serverless cold starts and is per-instance (not a durable distributed rate limiter).
- **Bounded candidate pools:** `match_buyer_requirements_semantic` caps at `100` semantic candidates before application-level quantity eligibility filtering; `match_waste_listings_semantic` caps at `50`. Partial embedding coverage is surfaced transparently in the UI.
- **No automated draft-conversion linkage write yet:** Opening `/listings/new?fromRec=<id>` or `/requirements/new?fromRec=<id>` prefills a draft and verifies ownership server-side, while leaving `discovery_recommendations.status` as `confirmed`/`pending` until explicitly updated.
- **No distributed background queue:** Embedding sync runs synchronously (bounded `10 s` timeout) during publish/semantic edit or explicit refresh clicks.

## 7. Environment Variable Troubleshooting (Windows / Local Development)

Next.js (`@next/env`) **never overrides pre-existing OS environment variables** with values from `.env.local`. If you see an unexpected `API_KEY_INVALID` error while `.env.local` contains a valid key, check whether a stale `GEMINI_API_KEY` is defined at the OS level (without printing the value):

```powershell
[bool][Environment]::GetEnvironmentVariable("GEMINI_API_KEY", "User")
[bool][Environment]::GetEnvironmentVariable("GEMINI_API_KEY", "Machine")
```

To remove a stale Windows User variable so Next.js loads `.env.local`:

```powershell
[Environment]::SetEnvironmentVariable("GEMINI_API_KEY", $null, "User")
```

*(If another local tool relies on that variable, update it rather than clearing it.)* Afterward, **restart your terminal/editor and the Next.js dev server** so the updated environment is picked up. On Vercel and CI/CD, supply secrets directly through platform environment variables.

## 8. Phase 6 Integration Points

- Confirmed recommendations and `material_substitution` payloads provide structured candidate materials ready for side-by-side comparison.
- Smart match cards link directly to live `/marketplace/listings/[id]` and `/marketplace/requirements/[id]` records with verified unit, MOQ, unreserved stock, and price values ready to feed the deterministic Phase 6 procurement cost calculator (`src/lib/domain/procurement.ts`).
