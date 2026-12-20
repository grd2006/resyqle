# Resyqle — Deployment, Auth Configuration, Demo Script & Smoke Test Guide

- **Official Project Name:** Resyqle
- **Official Tagline:** Waste Trading. Connecting Resources. Empowering Businesses.
- **Linked Supabase Project Ref:** `xnxyystgpckdnhtedlbl`

---

## 1. Exact Vercel Environment Variables

Configure these in **Vercel → Project → Settings → Environment Variables** (Production & Preview). Never prefix server-only secrets with `NEXT_PUBLIC_`.

### Required for Full Production Runtime

| Variable | Exposure | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public | Deployed origin, e.g. `https://<your-app>.vercel.app` (no trailing slash). Used for `metadataBase` and Open Graph URLs. |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Base Supabase project URL (`https://xnxyystgpckdnhtedlbl.supabase.co`, **not** `/rest/v1`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase publishable/anon key (all access enforced by RLS). |
| `GEMINI_API_KEY` | **Server-only** | Google Gemini API key for Waste/Resource Discovery, Material Substitution, and `gemini-embedding-2`. |
| `GEMINI_MODEL` | Server-only | `gemini-helium` (verified primary structured generation model). |
| `GEMINI_FALLBACK_MODEL` | Server-only | `gemini-4-hydrogen` (verified fallback generation model). |
| `GEMINI_EMBEDDING_MODEL` | Server-only | `gemini-embedding-2` (verified embedding model matching DB metadata). |
| `GEMINI_EMBEDDING_DIMENSIONS` | Server-only | `768` (must match deployed `vector(768)` columns). |

### Not Required for Ordinary Production Runtime

| Variable | Status | Reason |
| --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | **Omit on Vercel** | `createAdminClient()` is **not** called anywhere in ordinary app routes, Server Actions, or AI services. Every runtime query uses the cookie-aware RLS client (`src/lib/supabase/server.ts`). Keep the service-role key strictly local for manual admin/test scripts. |

---

## 2. Vercel Deployment Instructions

1. Ensure your latest commit (including Phase 8) is pushed to the connected GitHub repository (`resyqle`).
2. In **Vercel → Add New → Project**, import the `resyqle` GitHub repository.
3. Keep default Next.js build settings:
   - Framework Preset: **Next.js**
   - Build Command: `npm run build`
   - Install Command: `npm install`
   - Node.js Version: **20.x or 22.x** (24.x works locally; verify Vercel Project Settings matches a supported LTS runtime).
   - **No `vercel.json` is required.** `export const maxDuration = 60` is exported directly on the three AI pages (`/intelligence/discovery`, `/intelligence/alternatives`, `/intelligence/matches`) to accommodate the 45-second bounded AI generation deadline.
4. Add the **Required** environment variables from Section 1 (omit `SUPABASE_SERVICE_ROLE_KEY`).
5. Click **Deploy** and note the assigned production URL (`https://<your-app>.vercel.app`).
6. Update `NEXT_PUBLIC_SITE_URL` if Vercel assigns a custom domain or final alias, then trigger one redeploy so `metadataBase` reflects the exact public origin.

---

## 3. Supabase Production Authentication URL Configuration

After Vercel assigns your production URL, open **Supabase Dashboard → Authentication → URL Configuration**:

1. **Site URL:**
   - Set to: `https://<your-app>.vercel.app` (exact production origin, no trailing slash).
2. **Redirect URLs** (add exact routes — avoid broad `*` wildcards):
   - `https://<your-app>.vercel.app/auth/callback`
   - `https://<your-app>.vercel.app/reset-password`
   - `https://<your-app>.vercel.app/verify-email`
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/reset-password`
   - `http://localhost:3000/verify-email`

Notes:
- `src/app/auth/callback/route.ts` handles both PKCE (`?code=`) and OTP (`?token_hash=&type=`) confirmation/recovery links.
- Password recovery links always redirect to `/reset-password`.
- No database migrations or resets are needed — all 9 migrations are already deployed to `xnxyystgpckdnhtedlbl`.

---

## 4. Optional Synthetic Demo Data Preparation

> **Do NOT run automatically against production.** Only execute after explicit owner approval.

Available idempotent SQL files (both mark all rows `is_synthetic = true`, contain zero real companies/contacts, zero hardcoded passwords, and zero fake vector embeddings):

1. [supabase/seed.sql](../supabase/seed.sql) — Broad multi-industry fixtures (wood/sawdust, cotton offcuts, metal scrap, HDPE runners, rice husk, molded pulp).
2. [supabase/demo_abs_scenario.sql](../supabase/demo_abs_scenario.sql) — Focused **Recycled ABS plastic regrind** + **electronic enclosure buyer** + copper wire offcuts + corrugated cardboard offcuts (`INR` pricing, `1200 kg` eligible lot vs. `550 kg` ineligible lot ignoring `1000 kg` future estimate).

After inserting demo data (and optionally binding your two demo accounts in `business_members`), trigger **Refresh embeddings** on `/intelligence/matches` so real `gemini-embedding-2` 768-dim vectors are generated (minimal quota: 1 embedding call per listing/requirement).

---

## 5. Recommended Hackathon Demo Journey (Recycled ABS Plastic Regrind)

Use two accounts: a **Producer** (`Apex Polymer Trim Works (Synthetic)`) and a **Buyer** (`CircuitShell Enclosures (Synthetic)`). Clearly state during the demo that all sample businesses, prices, and transactions are **illustrative/synthetic**.

1. **Landing Page (`/`):** Open with the hero headline, 4-step workflow, honest impact framing, and **Get Started / Open Dashboard**.
2. **Producer — Waste Listing / AI Discovery (`/intelligence/discovery?mode=waste` & `/listings`):** Show the segregated **Black ABS Runner Regrind** listing (`1,200 kg` physical stock, `100 kg` MOQ, `₹58/kg`, `450 kg/month` future estimate labeled informational only) and run or show saved AI Waste Discovery.
3. **Buyer — Resource Discovery / Smart Matches (`/intelligence/matches?mode=buyer`):** Show buyer requirement for `500 kg` secondary ABS regrind for electronic enclosures. Notice **Natural Grey ABS (`550 kg` physical + `1,000 kg` future estimate)** is excluded when gross need exceeds stock, while **Black ABS (`1,200 kg`)** passes deterministically.
4. **Actual Marketplace Opportunity (`/marketplace?view=supply`):** Inspect the Black ABS listing and run the inline **Quantity Eligibility Checker**.
5. **Procurement Cost Calculator (`/procurement/calculator`):** Load the Black ABS listing (`500 kg` usable, `80%` yield → **`625 kg` gross**, `₹58/kg`, e.g. `₹3,500` transport, `₹4,000` processing, private conventional benchmark `₹115/kg` usable). Show material purchase value (`₹36,250`) vs. landed cost (`₹43,750`), effective cost per usable kg (`₹87.50`), and estimated savings vs. conventional (`₹57,500 - ₹43,750 = ₹13,750`).
6. **Side-by-Side Material Comparison (`/procurement/comparison`):** Compare virgin ABS baseline vs. the live ABS regrind listing and an AI substitution alternative (clearly marking unknown fields `Not provided` / `Requires testing`).
7. **Exchange Request (`/exchanges/new`):** Submit the request directly from the calculator (`625 kg` gross). Point out the buyer-private benchmark note (**never shown to the producer**).
8. **Producer Acceptance (`/exchanges` → Incoming):** Switch to the producer account, verify buyer benchmark/savings are **hidden**, and **Accept** (`unreserved_quantity` drops from `1,200 kg` to `575 kg`).
9. **Exchange Completion (`/exchanges/[id]`):** Complete the exchange as producer (`available_quantity` drops to `575 kg`, `reserved_quantity` returns to `0`, immutable price snapshot locked).
10. **Impact Dashboard (`/impact`):** Show producer completed outgoing quantity (`625 kg`, `₹36,250` value, **zero** buyer savings leaked) and buyer completed incoming quantity (`625 kg`, private estimated savings visible, **no fabricated CO2 or landfill-diversion claims**).

---

## 6. Post-Deployment Production Smoke Test (5–10 Minutes)

- [ ] Public homepage `/` renders cleanly with Resyqle favicon, Open Graph preview, and zero console errors.
- [ ] Sign up or sign in works; `/dashboard` loads with real counts and role-aware actions.
- [ ] `/marketplace?view=supply` and `?view=demand` load and apply filters cleanly.
- [ ] At least one AI recommendation action succeeds on `/intelligence/discovery` (verifies `GEMINI_API_KEY` + `maxDuration = 60` on Vercel).
- [ ] `/procurement/calculator` computes gross quantity, landed cost, and eligibility cleanly.
- [ ] `/exchanges` and `/impact` load without errors or console warnings.
- [ ] Verify in DevTools Network / Sources that no `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or internal SQL errors appear in the browser.
- [ ] Test one mobile viewport (`~390px`) for navigation drawer and horizontal overflow.
