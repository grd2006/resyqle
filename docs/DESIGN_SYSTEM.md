# Resyqle — Design System (`Premium Sustainable SaaS`)

- **Official Project Name:** Resyqle
- **Official Tagline:** Waste Trading. Connecting Resources. Empowering Businesses.
- **Selected Direction:** **Premium Sustainable SaaS** (supersedes any earlier Industrial Tech, dark-first, electric-lime, or graphite-based direction).

## 1. Visual Philosophy

Resyqle is designed as a modern, light-first B2B resource intelligence and procurement platform. It communicates industrial credibility, trust, resource efficiency, and economic opportunity—without recycling clichés, excessive leaf icons, neon gradients, cartoon nature imagery, or fabricated metrics.

## 2. Color Tokens (`src/app/globals.css`)

### Core Surfaces
| Token | CSS Variable | Hex | Usage |
| --- | --- | --- | --- |
| Main background | `--background` | `#F7F8F4` | Authenticated canvas and page sections |
| Primary surface | `--surface` / `--card` | `#FFFFFF` | Cards, forms, header, popovers |
| Secondary surface | `--surface-secondary` / `--muted` | `#F0F3EE` | Subtle grouped areas, hover fills |
| Soft green surface | `--surface-soft` / `--secondary` | `#E5EFE7` | Selected options, contextual guidance, soft badges |
| Border | `--border` | `#DCE5DE` | Standard subtle borders |
| Strong border | `--border-strong` / `--input` | `#C5D3C8` | Form inputs, emphasis borders |

### Brand Colors
| Token | CSS Variable | Hex | Usage |
| --- | --- | --- | --- |
| Deep forest green | `--forest` / `--sidebar` | `#122C24` | Sidebar, display headings, closing CTA |
| Primary action green | `--primary` | `#287D55` | Primary buttons, active indicators, selected states |
| Primary hover green | `--primary-hover` | `#206645` | Primary hover state |
| Dark secondary green | `--forest-secondary` | `#244238` | Borders/controls on forest-green surfaces |
| Soft accent green | `--brand-soft` | `#C8E8B5` | Subtle highlights on dark forest surfaces |

### Typography Colors (WCAG AA Checked)
| Token | CSS Variable | Hex | Notes |
| --- | --- | --- | --- |
| Primary text | `--foreground` | `#18251F` | High-contrast body and headings |
| Secondary text | `--ink-secondary` | `#43554B` | Supporting copy |
| Muted text | `--muted-foreground` | `#57675E` | Adjusted slightly darker than `#6B7C72` for WCAG AA >= 4.5:1 on `#F7F8F4` / `#E5EFE7` |
| On-dark text | `--on-dark` | `#F7F8F4` | Sidebar and dark CTA headings |
| On-dark muted | `--on-dark-muted` | `#A7C5B4` | Sidebar secondary links and descriptions |

### Semantic Colors
- Success: `#21834D` (`--success`)
- Warning: `#8A5306` (`--warning`, darkened for text contrast)
- Error / Destructive: `#B42318` (`--error`, `--destructive`)
- Information: `#1D4ED8` (`--info`, darkened for text contrast)

## 3. Typography

- **Headings, branding & prominent metrics:** `Manrope` (`--font-manrope`, loaded via `next/font/google` with `system-ui` fallback).
- **Body, navigation, forms & tables:** `Inter` (`--font-inter`, loaded via `next/font/google` with `system-ui` fallback).
- **Numeric alignment:** Use `.tabular-nums` for quantities, prices, budgets, percentages, and dashboard counts.
- **Restraint:** Avoid oversized dashboard headings; reserve bold display sizes for the public landing page hero.

## 4. Layout, Geometry & Spacing

- 4px-based spacing system.
- Border radii: `8–12px` for buttons, inputs, cards, and dialogs (`--radius: 0.625rem`). Slightly larger (`rounded-2xl`) only on prominent landing sections and auth cards.
- Low-elevation shadows (`--shadow-xs`, `--shadow-sm`, `--shadow-md`) paired with crisp `1px` borders.
- **Authenticated Shell:** Deep forest-green fixed desktop sidebar (`#122C24`, `w-64`), clean white sticky header, off-white canvas (`#F7F8F4`), white cards. Mobile collapses sidebar into an accessible `Sheet` drawer.
- **Authentication Pages:** Split-screen desktop layout (forest-green left brand panel + white form card), single-column mobile.

## 5. Motion

- Framer Motion is wrapped globally with `<MotionConfig reducedMotion="user">` in `src/app/layout.tsx`.
- Keep transitions purposeful and brief (landing entrance fade, onboarding step transition).
- Avoid continuous decorative animations, heavy parallax, or blocking interactions.

## 6. Branding & Icons

- **Icons:** Lucide React exclusively. Prefer industrial, material, logistics, exchange, and analysis metaphors (`Factory`, `PackageSearch`, `ArrowLeftRight`, `Scale`, `Calculator`, `GitCompareArrows`, `Waypoints`). Avoid using leaf icons everywhere.
- **Wordmark:** Centralized in `src/components/shared/brand-mark.tsx` (original geometric interconnected flow SVG + `Resyqle`). Temporary and replaceable from one file; never uses generic recycling arrows.
- **Imagery:** Prefer lightweight original geometric SVGs (`src/components/shared/resource-flow-graphic.tsx`) or industrial material photography when justified. No random forest/plant stock photos or fake product screenshots.

## 7. Components & Forms

Built on existing `shadcn/ui` (`base-nova` / `@base-ui/react`) primitives under `src/components/ui/`:
- `Button` (`default`, `dark`, `secondary`, `outline`, `ghost`, `destructive`, `destructive-soft`, `link`) — remember Base UI uses `render={<Link ... />}` with `nativeButton={false}` instead of `asChild`.
- `Input`, `PasswordInput` (accessible show/hide toggle), `Textarea`, `Label`, `Select`, `Checkbox`.
- `Card`, `Badge`, `Separator`, `Alert`, `Skeleton`, `Progress`, `Avatar`, `Sheet`, `DropdownMenu`.
- Shared cross-feature helpers under `src/components/shared/`: `BrandMark`, `PageHeader`, `SectionHeader`, `EmptyState`, `FieldError`, `ToastProvider`/`useToast`, `ResourceFlowGraphic`.

**Future UI consistency rules:**
- Always use numeric textboxes (never sliders) for quantity, price, budget, and distance inputs.
- Use a single shared measurement unit selector per waste listing.
- Clearly label hypothetical AI suggestions versus actual registered businesses and buyer requirements.
- Never fabricate statistics, savings, trend arrows, or unverified environmental claims.

## 8. Scrollbars

Semantic scrollbar custom properties are defined in `src/app/globals.css` with zero JS scrollbar dependencies:

| Surface | Thumb | Thumb Hover | Track | Size |
| --- | --- | --- | --- | --- |
| Global light surfaces (main content, dialogs, dropdowns, textareas, future tables) | `#B5C8BC` (`--scrollbar-thumb`) | `#8DAA98` (`--scrollbar-thumb-hover`) | `transparent` | `7px` |
| Deep forest-green sidebar & mobile navigation drawer (`.scrollbar-forest`) | `#496B5C` (`--scrollbar-sidebar-thumb`) | `#729584` (`--scrollbar-sidebar-thumb-hover`) | `transparent` | `6px` |

- Rounded (`border-radius: 9999px`) with native arrow buttons hidden via `::-webkit-scrollbar-button { display: none; }` on Chromium, Edge, and Safari.
- Standard `scrollbar-width: thin` and `scrollbar-color` are wrapped in `@supports not selector(::-webkit-scrollbar)` (Firefox fallback) so Chromium/Safari keep full rounded arrow-less WebKit styling.
- `@media (forced-colors: active)` reverts to OS high-contrast scrollbars for accessibility.
- Native scrolling, keyboard navigation, touch inertia, and scrollbar dragging are preserved.
