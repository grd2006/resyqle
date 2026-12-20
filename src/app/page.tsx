import Link from "next/link";
import {
  ArrowRight,
  ArrowLeftRight,
  BarChart3,
  Calculator,
  Check,
  Factory,
  GitCompareArrows,
  PackageSearch,
  Scale,
  ShieldCheck,
  Sparkles,
  Store,
  Waypoints,
  AlertCircle,
  Lock,
} from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { ResourceFlowGraphic } from "@/components/shared/resource-flow-graphic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/features/landing/landing-motion";
import { LandingAuthNav } from "@/features/landing/landing-auth-nav";
import { siteConfig } from "@/config/site";

const PROBLEMS = [
  {
    title: "Valuable waste goes unrecognized",
    description:
      "Businesses routinely dispose of manufacturing offcuts, regrind, and by-products that could serve as practical inputs for other industries.",
  },
  {
    title: "Producers lack buyer visibility",
    description:
      "Operations teams rarely know which industries can use a material stream, what applications fit, or which businesses actively need that supply.",
  },
  {
    title: "Buyers struggle to source alternatives",
    description:
      "Procurement teams face fragmented outreach when trying to find reliable secondary materials that meet real quantity and specification needs.",
  },
  {
    title: "Sticker price hides true cost",
    description:
      "A low listed waste price can still cost more once processing yield loss, transportation, and preparation expenses are accounted for.",
  },
] as const;

const CAPABILITIES = [
  {
    icon: Store,
    title: "Two-Way Circular Marketplace",
    description:
      "Browse published waste listings or active buyer demand on a reverse marketplace with unit-aware search and filtering.",
  },
  {
    icon: Sparkles,
    title: "AI Waste Discovery",
    description:
      "Analyze private raw materials and manufacturing processes to uncover overlooked by-product streams—always requiring producer confirmation.",
  },
  {
    icon: PackageSearch,
    title: "AI Resource Discovery",
    description:
      "Surface potentially usable waste-derived inputs aligned with a buyer's industrial operations and intended applications.",
  },
  {
    icon: Waypoints,
    title: "Material Substitution",
    description:
      "Explore alternative materials alongside practical benefits, limitations, processing needs, and sourcing trade-offs.",
  },
  {
    icon: GitCompareArrows,
    title: "Semantic Smart Matching",
    description:
      "Pair compatible supply and demand using vector similarity strictly after deterministic MOQ, unit, and unreserved stock filters.",
  },
  {
    icon: Calculator,
    title: "Procurement Cost Calculator",
    description:
      "Deterministic calculations for usable yield, gross purchase quantity, freight, processing costs, and effective cost per usable unit.",
  },
  {
    icon: Scale,
    title: "Side-by-Side Material Comparison",
    description:
      "Compare a conventional baseline against up to three alternatives from manual entries, live listings, or saved AI recommendations.",
  },
  {
    icon: ArrowLeftRight,
    title: "Secure Exchange Management",
    description:
      "Full request, acceptance, rejection, cancellation, and completion lifecycle backed by atomic inventory reservations and immutable snapshots.",
  },
  {
    icon: BarChart3,
    title: "Circular Economy Impact Tracking",
    description:
      "Role-separated reporting built strictly on completed exchanges, dimension-safe quantities, transaction value, and private buyer savings.",
  },
] as const;

const STEPS = [
  {
    number: "01",
    title: "Discover or list resources",
    description:
      "Onboard as a producer, buyer, or both. List available stock or surface overlooked waste and secondary-resource ideas with advisory AI.",
  },
  {
    number: "02",
    title: "Find suitable opportunities",
    description:
      "Search the supply and reverse marketplaces or run Smart Matching with strict MOQ, compatible unit, and unreserved stock filtering.",
  },
  {
    number: "03",
    title: "Evaluate suitability & true cost",
    description:
      "Check yield-adjusted gross quantities, freight, processing expenses, and material trade-offs side by side before committing.",
  },
  {
    number: "04",
    title: "Exchange & track real impact",
    description:
      "Reserve inventory atomically, complete exchanges with immutable price snapshots, and review recorded volumes and procurement value.",
  },
] as const;

const PRODUCER_BENEFITS = [
  "Discover overlooked waste resources from your actual processes",
  "Identify potential applications and real active buyer demand",
  "Publish available stock with MOQ, single unit, and clear descriptions",
  "Manage incoming requests, reservations, completions, and material sales",
] as const;

const BUYER_BENEFITS = [
  "Discover alternative secondary materials for intended applications",
  "Find compatible suppliers with verified unreserved stock eligibility",
  "Evaluate true landed procurement costs including yield and processing",
  "Compare alternatives side by side and manage sourcing privately",
] as const;

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header Navigation */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium text-ink-secondary md:flex"
          >
            <a
              href="#features"
              className="transition-colors hover:text-forest"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="transition-colors hover:text-forest"
            >
              How It Works
            </a>
            <a
              href="#impact"
              className="transition-colors hover:text-forest"
            >
              Impact
            </a>
          </nav>

          <LandingAuthNav />
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-surface">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-24">
            <FadeIn className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-soft px-3 py-1 text-xs font-medium text-forest">
                <ShieldCheck className="size-3.5 shrink-0 text-primary" />
                {siteConfig.tagline}
              </div>

              <h1 className="font-heading text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-forest sm:text-[2.9rem] lg:text-[3.2rem]">
                Waste isn&apos;t the end of a resource. It&apos;s the beginning
                of another opportunity.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-[1.0625rem]">
                Resyqle helps businesses discover, exchange and reuse industrial
                waste through AI-powered resource intelligence, smarter
                procurement and a connected circular marketplace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="lg"
                  nativeButton={false}
                  render={<Link href="/register" />}
                >
                  Get Started
                  <ArrowRight />
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  nativeButton={false}
                  render={<a href="#how-it-works" />}
                >
                  Explore How It Works
                </Button>
              </div>

              <p className="text-xs text-muted-foreground">
                One business account supports waste producer, resource buyer, or
                dual-role workflows with strict row-level data isolation.
              </p>
            </FadeIn>

            <FadeIn delay={0.08} className="lg:col-span-6">
              <ResourceFlowGraphic variant="light" />
            </FadeIn>
          </div>
        </section>

        {/* Problem */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              The Problem
            </p>
            <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-forest">
              Industrial by-products sit disconnected from real demand
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Turning waste into secondary feedstock is rarely just a listing
              problem—it is a discovery, eligibility, and total-cost problem.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PROBLEMS.map((item) => (
              <div
                key={item.title}
                className="flex flex-col rounded-xl border border-border bg-surface p-5"
              >
                <span className="flex size-8 items-center justify-center rounded-lg bg-surface-secondary text-ink-secondary">
                  <AlertCircle className="size-4" />
                </span>
                <h3 className="mt-4 font-heading text-sm font-semibold text-forest">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Solution */}
        <section className="border-y border-border bg-surface-soft/55 py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                The Resyqle Approach
              </p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-forest">
                AI discovery paired with deterministic procurement discipline
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
                Resyqle combines a two-way supply and reverse-demand marketplace
                with advisory AI pipelines for discovery, substitution, and
                semantic matching. Every commercial decision—unit conversion,
                minimum order quantity, unreserved stock, yield-adjusted cost,
                and inventory reservation—is enforced deterministically in
                TypeScript and PostgreSQL, never guessed by a language model.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
              {[
                {
                  title: "Advisory AI, human confirmation",
                  body: "Hypothetical AI ideas stay clearly separated from live registered businesses and active listings.",
                },
                {
                  title: "Strict quantity eligibility",
                  body: "A listing qualifies only when MOQ ≤ required gross quantity ≤ unreserved stock.",
                },
                {
                  title: "Private operational data",
                  body: "Internal manufacturing notes and buyer conventional benchmarks stay isolated by RLS.",
                },
                {
                  title: "Atomic exchange integrity",
                  body: "PostgreSQL row locking prevents over-allocation and locks agreed prices in immutable snapshots.",
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-border bg-surface p-4"
                >
                  <h3 className="font-heading text-xs font-semibold text-forest">
                    {pillar.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {pillar.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Core Capabilities */}
        <section
          id="features"
          className="scroll-mt-20 mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20"
        >
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                Core Capabilities
              </p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-forest">
                End-to-end circular resource intelligence and exchange
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
                Every workflow connects seamlessly from initial discovery to
                completed exchange records.
              </p>
            </div>
            <Badge variant="soft" className="self-start sm:self-auto">
              Implemented in V1
            </Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="flex flex-col rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border-strong"
                >
                  <span className="flex size-9 items-center justify-center rounded-lg border border-border bg-surface-soft text-primary">
                    <Icon className="size-4" />
                  </span>
                  <h3 className="mt-4 font-heading text-sm font-semibold text-forest">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                    {cap.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-y border-border bg-surface py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mb-12 max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                How It Works
              </p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-forest">
                Four steps from waste stream to recorded exchange
              </h2>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step) => (
                <div
                  key={step.number}
                  className="flex flex-col border-t-2 border-primary/30 pt-5"
                >
                  <span className="font-heading text-2xl font-bold tabular-nums text-primary">
                    {step.number}
                  </span>
                  <h3 className="mt-3 font-heading text-base font-semibold text-forest">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Producer & Buyer Value */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              Producer &amp; Buyer Value
            </p>
            <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-forest">
              Built for both sides of industrial resource flow
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
              A single business account supports waste producer operations,
              resource buyer procurement, or both—without duplicate accounts.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="flex flex-col rounded-2xl border border-border bg-surface p-7 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface-soft text-primary">
                  <Factory className="size-5" />
                </span>
                <Badge variant="soft">For Producers</Badge>
              </div>
              <h3 className="mt-5 font-heading text-xl font-bold text-forest">
                Convert disposal costs into structured supply
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Keep internal processes private while turning verified
                industrial by-products into discoverable commercial listings.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-foreground">
                {PRODUCER_BENEFITS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col rounded-2xl border border-border-strong bg-surface-soft/55 p-7">
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-forest text-brand-soft">
                  <PackageSearch className="size-5" />
                </span>
                <Badge variant="neutral">For Buyers</Badge>
              </div>
              <h3 className="mt-5 font-heading text-xl font-bold text-forest">
                Source viable alternatives with full cost clarity
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Evaluate secondary materials against real MOQ, stock, and yield
                constraints while keeping conventional price benchmarks private.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-foreground">
                {BUYER_BENEFITS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Honest Impact Measurement */}
        <section
          id="impact"
          className="scroll-mt-20 border-t border-border bg-surface py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                  Measurable Impact
                </p>
                <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-forest">
                  Real recorded exchanges—never fabricated sustainability claims
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
                  Resyqle reports operational metrics derived strictly from
                  completed platform exchanges: exchanged material quantities
                  grouped by compatible unit dimensions, producer transaction
                  value separated by currency, and private estimated buyer
                  procurement savings compared with each buyer&apos;s own
                  conventional benchmark.
                </p>
                <p className="mt-3 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                  Resyqle does not claim independently verified landfill
                  diversion, carbon emissions avoided, water savings, or energy
                  savings without supporting third-party lifecycle data.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
                {[
                  {
                    icon: BarChart3,
                    label: "Completed Exchanges Only",
                    detail:
                      "Draft, pending, rejected, and cancelled requests never inflate reported quantities or revenue.",
                  },
                  {
                    icon: Scale,
                    label: "Unit- & Currency-Safe Totals",
                    detail:
                      "Mass, volume, and count quantities stay separated, and different currencies are never summed blindly.",
                  },
                  {
                    icon: Lock,
                    label: "Private Buyer Benchmarks",
                    detail:
                      "Producers never see a buyer's conventional baseline price, freight cost, or estimated savings.",
                  },
                ].map((metric) => {
                  const Icon = metric.icon;
                  return (
                    <div
                      key={metric.label}
                      className="flex items-start gap-3 rounded-xl border border-border bg-background p-4"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-soft text-primary">
                        <Icon className="size-4" />
                      </span>
                      <div>
                        <h3 className="font-heading text-sm font-semibold text-forest">
                          {metric.label}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                          {metric.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="rounded-2xl bg-forest px-6 py-12 text-center text-on-dark sm:px-12 sm:py-16">
            <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-[#355A4C] bg-forest-secondary text-brand-soft">
              <ArrowLeftRight className="size-5" />
            </div>
            <h2 className="mx-auto mt-5 max-w-2xl font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              Start turning overlooked waste into measurable resource value.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-on-dark-muted sm:text-base">
              Register your business, choose producer, buyer, or dual-role
              capabilities, and explore the marketplace, AI discovery tools,
              cost calculator, and exchange workflow.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                className="bg-brand-soft text-forest hover:bg-[#B8DF9F]"
                nativeButton={false}
                render={<Link href="/register" />}
              >
                Get Started
                <ArrowRight />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="border-[#3B6454] bg-transparent text-on-dark hover:bg-forest-secondary"
                nativeButton={false}
                render={<Link href="/login" />}
              >
                Sign In
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div>
            <BrandMark showTagline />
            <p className="mt-3 max-w-md text-xs leading-relaxed text-muted-foreground">
              {siteConfig.description}
            </p>
          </div>
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-secondary"
          >
            <a href="#features" className="hover:text-forest">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-forest">
              How It Works
            </a>
            <a href="#impact" className="hover:text-forest">
              Impact
            </a>
            <Link href="/login" className="hover:text-forest">
              Sign In
            </Link>
            <Link href="/register" className="hover:text-forest">
              Get Started
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
