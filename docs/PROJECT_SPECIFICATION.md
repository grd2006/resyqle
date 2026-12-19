# Resyqle — Project Specification

- **Official Project Name:** Resyqle
- **Official Tagline:** Waste Trading. Connecting Resources. Empowering Businesses.
- **Repository / Package Name:** `resyqle`
- **Project Type:** Hackathon B2B SaaS Web Application (production-ready architecture, deployable to Vercel)

## 1. Overview

Resyqle is an AI-powered B2B circular resource intelligence and exchange platform that connects businesses generating waste with businesses that can utilize that waste as a resource.

Unlike conventional marketplaces, Resyqle proactively discovers waste materials that producers may not realize have commercial value and recommends waste-derived resources that buyers may not realize they can use.

## 2. Finalized Functional Requirements

### 2.1 Waste Producer

- Business profile and operational information.
- Manual waste listing creation and management.
- AI-powered discovery of potentially overlooked waste streams based on the business profile, raw materials, and manufacturing processes.
- Prompt producers to confirm whether they actually generate each discovered waste material.
- For confirmed waste streams, explain potential applications, relevant industries, and actual registered buyer requirements where available.
- Allow confirmed discoveries to become marketplace listings.
- Listing fields:
  - Available stock quantity.
  - Minimum order quantity (MOQ).
  - Price per measurement unit.
  - **One shared measurement unit** for all quantity-related fields within a listing.
  - Optional generation frequency and estimated quantity generated per cycle (informational only; never treated as available stock).
  - Free-text waste description with a suggested template covering:
    1. Original source material
    2. Waste generation process
    3. Composition
    4. Condition
    5. Treatments
    6. Contamination (where relevant)
- **No structured material passports** or category-specific material property forms.

### 2.2 Resource Buyer

- Business profile and operational information.
- Manual material requirements creation and management.
- AI-powered discovery of useful waste-derived resources based on business activities.
- Intelligent material substitution when required materials are unavailable, expensive, or have potentially better alternatives.
- Material recommendations based on intended application and functional requirements.
- Procurement filters including required quantity, budget, measurement unit, and other relevant criteria.
- Side-by-side comparison of original and alternative materials.
- Explain benefits, limitations, processing requirements, and relevant trade-offs.

### 2.3 Two-Way Marketplace

- **Supply marketplace:** Producers publish waste listings for discovery and procurement.
- **Reverse demand marketplace:** Buyers publish active material requirements so producers can respond to real demand.
- Both sides can discover relevant opportunities.
- **Honest labeling:** Clearly distinguish hypothetical AI-discovered applications from actual registered businesses and active marketplace requirements.

### 2.4 Mandatory Quantity Filtering (Deterministic)

A supplier listing is eligible only when:

```text
minimum_order_quantity <= required_quantity <= available_quantity
```

Rules:

- This is a strict deterministic constraint, not an AI ranking preference.
- Normalize compatible measurement units before comparison (e.g., kg ↔ metric ton).
- Never directly compare incompatible measurement dimensions without a reliable conversion (e.g., mass vs. volume vs. count).
- Future estimated waste generation must **never** be treated as currently available stock.
- Where usable material yield affects the gross purchase quantity required, apply quantity eligibility checks to that **gross purchase quantity**.

### 2.5 Procurement Cost Calculator (Deterministic)

Calculate estimated procurement cost using deterministic code (never an LLM):

- Required usable material quantity
- Listed material price
- Transportation expenses
- Processing expenses
- Usable material yield
- Gross purchase quantity required to achieve the usable quantity
- Effective cost per usable unit
- Estimated savings compared with conventional material procurement

### 2.6 Exchange Management

- Support exchange lifecycle states: request, acceptance, rejection, cancellation, completion.
- Atomically update listing inventory upon commitment/completion as defined in the database design phase.
- Prevent inventory over-allocation and negative available quantities.

### 2.7 Impact Tracking

- Track completed exchanges.
- Track exchanged material quantities.
- Track producer revenue.
- Track estimated buyer savings.
- Do **not** fabricate environmental impact statistics or claim verified landfill diversion without supporting data.

## 3. AI Requirements

Four intelligence pipelines built on **shared AI infrastructure** (no separate trained models):

1. **Waste Discovery Engine** — Proactively surfaces overlooked waste streams from producer profiles, raw materials, and processes.
2. **Resource Discovery Engine** — Surfaces useful waste-derived resources aligned with buyer business activities.
3. **Material Substitution Engine** — Proposes alternative materials with benefits, limitations, processing requirements, and trade-offs.
4. **Intelligent Matching Engine** — Assists ranking/explanation across supply listings and demand requirements **after** deterministic eligibility constraints.

Constraints:

- All AI outputs are advisory.
- Validate structured AI responses strictly with Zod.
- Enforce deterministic business rules independently of LLM output.
- Do not invent real suppliers, buyer requirements, material properties, or verified compatibility claims.
- No dedicated AI confidence interface, evidence dashboard, or admin validation dashboard is required.

## 4. UI and UX Requirements

- Professional, modern B2B SaaS application.
- Prioritize practical usability over decorative interactions.
- Use numeric textboxes for quantity, price, budget, distance, and other precise numeric inputs (**no sliders** for precise numeric inputs).
- Use a shared measurement unit selector for listing quantities.
- Use dropdowns for suitable categorical inputs.
- Use multiline textboxes for material and business descriptions.
- Maintain accessible forms, consistent layouts, loading states, empty states, and error states.
- Detailed visual identity is deferred to a dedicated design phase.

## 5. Future Improvements (Deferred — Do Not Implement Now)

- Recurring supply matching.
- Material sample requests.
- Multi-supplier procurement optimization.

## 6. Explicitly Excluded Features

- Structured material passports (and category-specific material property forms).
- Circular supply chain network discovery.
- Market intelligence and demand analytics.
- Dedicated AI confidence or evidence interface.
- Integrated payment processing.
- Blockchain or cryptocurrency functionality.
