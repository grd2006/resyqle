import Link from "next/link";
import { ShieldCheck, ArrowLeftRight, Layers } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { ResourceFlowGraphic } from "@/components/shared/resource-flow-graphic";
import { siteConfig } from "@/config/site";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-12">
      {/* Forest-green brand panel (desktop) */}
      <aside className="hidden lg:col-span-5 lg:flex lg:flex-col lg:justify-between bg-forest px-10 py-10 text-on-dark xl:px-14">
        <div>
          <Link
            href="/"
            className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft"
          >
            <BrandMark tone="dark" size="lg" />
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-on-dark-muted">
            {siteConfig.tagline}
          </p>
        </div>

        <div className="my-10 space-y-6">
          <ResourceFlowGraphic variant="dark" />
          <div className="grid gap-3.5 text-xs text-on-dark-muted">
            <div className="flex items-start gap-2.5">
              <ArrowLeftRight className="mt-0.5 size-4 shrink-0 text-brand-soft" />
              <span>
                One business account can operate as a waste producer, a resource
                buyer, or both.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Layers className="mt-0.5 size-4 shrink-0 text-brand-soft" />
              <span>
                Public marketplace profiles stay separated from private contact
                and operational data.
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-soft" />
              <span>
                Protected by PostgreSQL Row Level Security and verified business
                ownership.
              </span>
            </div>
          </div>
        </div>

        <p className="text-xs text-on-dark-muted/80">
          {siteConfig.name} · Built for B2B circular resource exchange.
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-8 lg:col-span-7 lg:px-14">
        <div className="mx-auto w-full max-w-[440px]">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="inline-flex">
              <BrandMark tone="light" />
            </Link>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-8">
            <div className="mb-6">
              <h1 className="font-heading text-2xl font-bold tracking-tight text-forest">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                {subtitle}
              </p>
            </div>
            {children}
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            <Link
              href="/"
              className="underline-offset-4 hover:text-foreground hover:underline"
            >
              Return to {siteConfig.name} home
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
