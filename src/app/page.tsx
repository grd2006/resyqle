import Link from "next/link";
import {
  ArrowRight,
  Factory,
  PackageSearch,
  Sparkles,
  GitCompareArrows,
  Calculator,
  Scale,
  ArrowLeftRight,
  BarChart3,
  Store,
  Waypoints,
  Check,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { ResourceFlowGraphic } from "@/components/shared/resource-flow-graphic";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FadeIn } from "@/features/landing/landing-motion";
import { siteConfig } from "@/config/site";

const STEPS = [
  {
    number: "01",
    title: "Create a business profile",
    description:
      "Register once as a waste producer, resource buyer, or both. Public marketplace identity stays separated from private contact and operational context.",
    status: "Available now",
    live: true,
  },
  {
    number: "02",
    title: "List waste or post requirements",
    description:
      "Record available stock, MOQ, shared units, and free-text material details—or publish reverse-marketplace procurement needs.",
    status: "Phase 4",
    live: false,
  },
  {
    number: "03",
    title: "Discover compatible opportunities",
    description:
      "Combine deterministic MOQ, unit, and stock checks with advisory AI waste discovery, resource discovery, and substitution.",
    status: "Phase 5",
    live: false,
  },
  {
    number: "04",
    title: "Evaluate and exchange resources",
    description:
      "Compare yield-adjusted procurement costs, reserve inventory atomically, and track completed exchanges without fabricated claims.",
    status: "Phases 4 & 6",
    live: false,
  },
] as const;

const CAPABILITIES = [
  {
    icon: Sparkles,
    title: "AI Waste Discovery",
    description:
      "Surfaces potentially overlooked industrial by-products from private manufacturing inputs and processes—always requiring producer confirmation.",
    phase: "Phase 5",
  },
  {
    icon: PackageSearch,
    title: "AI Resource Discovery",
    description:
      "Identifies reusable or waste-derived input candidates aligned with buyer activities and intended applications.",
    phase: "Phase 5",
  },
  {
    icon: Waypoints,
    title: "Material Substitution",
    description:
      "Suggests practical material alternatives alongside processing requirements, limitations, and trade-offs.",
    phase: "Phase 5",
  },
  {
    icon: GitCompareArrows,
    title: "Intelligent Matching",
    description:
      "Ranks supply and demand candidates strictly after deterministic unit normalization, MOQ, and unreserved stock filters.",
    phase: "Phase 5",
  },
  {
    icon: Store,
    title: "Reverse Marketplace",
    description:
      "Allows buyers to publish active material requirements so waste producers can respond to verified industrial demand.",
    phase: "Phase 4",
  },
  {
    icon: Calculator,
    title: "Procurement Cost Calculator",
    description:
      "Deterministic calculations for usable yield, gross purchase quantity, transport, processing, and effective cost per usable unit.",
    phase: "Phase 4",
  },
  {
    icon: Scale,
    title: "Material Comparison",
    description:
      "Side-by-side evaluation of conventional inputs versus alternative industrial by-products to support procurement decisions.",
    phase: "Phase 4",
  },
  {
    icon: BarChart3,
    title: "Circular Exchange & Impact",
    description:
      "Atomic inventory reservations, immutable exchange snapshots, and unit-safe summaries derived strictly from completed deals.",
    phase: "Phase 6",
  },
] as const;

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Header */}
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
              href="#how-it-works"
              className="transition-colors hover:text-forest"
            >
              How It Works
            </a>
            <a
              href="#for-producers"
              className="transition-colors hover:text-forest"
            >
              For Producers
            </a>
            <a
              href="#for-buyers"
              className="transition-colors hover:text-forest"
            >
              For Buyers
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/login" />}
            >
              Sign In
            </Button>
            <Button
              size="sm"
              nativeButton={false}
              render={<Link href="/register" />}
            >
              Get Started
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-border bg-surface">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-24">
            <FadeIn className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-soft px-3 py-1 text-xs font-medium text-forest">
                <ShieldCheck className="size-3.5 text-primary" />
                {siteConfig.tagline}
              </div>

              <h1 className="font-heading text-4xl font-extrabold leading-[1.08] tracking-[-0.03em] text-forest sm:text-5xl lg:text-[3.25rem]">
                Turn industrial waste into business value.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-[1.0625rem]">
                Resyqle is a B2B circular resource intelligence and exchange
                platform that helps businesses discover, evaluate, and trade
                industrial by-products as alternative raw materials—backed by
                deterministic quantity controls and enterprise data isolation.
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
                Current release: account registration, business onboarding, and
                secure workspace foundation. Marketplace and AI engines launch in
                subsequent phases.
              </p>
            </FadeIn>

            <FadeIn delay={0.08} className="lg:col-span-6">
              <ResourceFlowGraphic variant="light" />
            </FadeIn>
          </div>
        </section>

        {/* Two-Way Journeys: Producers & Buyers */}
        <section
          id="for-producers"
          className="scroll-mt-20 mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20"
        >
          <div className="mb-10 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              Two-Way Platform
            </p>
            <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-forest">
              Built for both sides of industrial resource flow
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
              A single business account supports producer operations, buyer
              procurement, or both—without duplicate accounts or exposed private
              data.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Producer Journey */}
            <div className="flex flex-col rounded-2xl border border-border bg-surface p-7 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-surface-soft text-primary border border-border">
                  <Factory className="size-5" />
                </span>
                <Badge variant="soft">For Waste Producers</Badge>
              </div>
              <h3 className="mt-5 font-heading text-xl font-bold text-forest">
                Convert disposal liabilities into commercial supply
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Identify overlooked by-products, keep internal manufacturing
                notes private, and connect with businesses that can actually use
                your output.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-foreground">
                {[
                  {
                    text: "Set up business role, industry, and private operational context",
                    status: "Live",
                  },
                  {
                    text: "Identify valuable waste streams with producer confirmation",
                    status: "Phase 5",
                  },
                  {
                    text: "List available stock, MOQ, shared unit, and free-text specs",
                    status: "Phase 4",
                  },
                  {
                    text: "Discover real buyer requirements on the reverse marketplace",
                    status: "Phase 4",
                  },
                ].map((item) => (
                  <li key={item.text} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span className="flex-1">{item.text}</span>
                    <span
                      className={
                        item.status === "Live"
                          ? "rounded bg-surface-soft px-1.5 py-0.5 text-[0.65rem] font-semibold text-success"
                          : "rounded bg-surface-secondary px-1.5 py-0.5 text-[0.65rem] font-medium text-muted-foreground"
                      }
                    >
                      {item.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Buyer Journey */}
            <div
              id="for-buyers"
              className="scroll-mt-20 flex flex-col rounded-2xl border border-border-strong bg-surface-soft/55 p-7"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-forest text-brand-soft">
                  <PackageSearch className="size-5" />
                </span>
                <Badge variant="neutral">For Resource Buyers</Badge>
              </div>
              <h3 className="mt-5 font-heading text-xl font-bold text-forest">
                Source viable alternatives with full cost clarity
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                Evaluate industrial by-products against real MOQ, stock, and
                yield constraints while keeping your conventional baseline
                benchmarks strictly private.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-foreground">
                {[
                  {
                    text: "Separate public company profile from private procurement context",
                    status: "Live",
                  },
                  {
                    text: "Discover alternative industrial materials for target applications",
                    status: "Phase 5",
                  },
                  {
                    text: "Post active procurement requirements to attract supply",
                    status: "Phase 4",
                  },
                  {
                    text: "Compare yield-adjusted total procurement costs deterministically",
                    status: "Phase 4",
                  },
                ].map((item) => (
                  <li key={item.text} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span className="flex-1">{item.text}</span>
                    <span
                      className={
                        item.status === "Live"
                          ? "rounded bg-surface px-1.5 py-0.5 text-[0.65rem] font-semibold text-success border border-border"
                          : "rounded bg-surface/80 px-1.5 py-0.5 text-[0.65rem] font-medium text-muted-foreground border border-border"
                      }
                    >
                      {item.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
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
                From business profile to verified exchange
              </h2>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step) => (
                <div
                  key={step.number}
                  className="relative flex flex-col border-t-2 border-border pt-5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-2xl font-bold tabular-nums text-primary">
                      {step.number}
                    </span>
                    <Badge variant={step.live ? "success" : "neutral"}>
                      {step.status}
                    </Badge>
                  </div>
                  <h3 className="mt-4 font-heading text-base font-semibold text-forest">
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

        {/* Feature Overview (Honest Informational Preview) */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                Platform Architecture
              </p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-forest">
                More than a classified listings board
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary sm:text-base">
                Preview of the V1 capabilities built on Resyqle&apos;s deployed
                PostgreSQL, pgvector, and deterministic domain foundation.
              </p>
            </div>
            <Badge variant="outline" className="self-start sm:self-auto">
              Informational Preview · Phases 4–6
            </Badge>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="flex flex-col rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border-strong"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex size-9 items-center justify-center rounded-lg bg-surface-soft text-primary">
                      <Icon className="size-4" />
                    </span>
                    <span className="text-[0.6875rem] font-medium text-muted-foreground">
                      {cap.phase}
                    </span>
                  </div>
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

        {/* Closing Forest-Green CTA */}
        <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 sm:pb-20">
          <div className="rounded-2xl bg-forest px-6 py-12 text-center text-on-dark sm:px-12 sm:py-16">
            <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-forest-secondary text-brand-soft border border-[#355A4C]">
              <ArrowLeftRight className="size-5" />
            </div>
            <h2 className="mx-auto mt-5 max-w-2xl font-heading text-3xl font-bold tracking-tight sm:text-4xl">
              Prepare your business for circular resource exchange.
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-on-dark-muted sm:text-base">
              Create your account and complete business onboarding today so your
              profile is ready as marketplace, AI discovery, and exchange tools
              come online.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                className="bg-brand-soft text-forest hover:bg-[#B8DF9F]"
                nativeButton={false}
                render={<Link href="/register" />}
              >
                Create Business Account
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
            <a href="#how-it-works" className="hover:text-forest">
              How It Works
            </a>
            <a href="#for-producers" className="hover:text-forest">
              For Producers
            </a>
            <a href="#for-buyers" className="hover:text-forest">
              For Buyers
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
