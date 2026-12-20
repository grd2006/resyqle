import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Package,
  ClipboardList,
  ArrowLeftRight,
  Calculator,
  CheckCircle2,
  GitCompareArrows,
  Sparkles,
  Scale,
  Store,
  Waypoints,
  Building2,
  User,
  Lock,
  Globe2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, SectionHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
  getDashboardCounts,
} from "@/lib/db/queries";
import { getRecommendationCount } from "@/lib/db/intelligence";
import { getExchangeDashboardCounts } from "@/lib/db/exchanges";
import { formatCapabilityLabel } from "@/lib/validation/business";

export const metadata: Metadata = {
  title: "Dashboard",
};

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const [counts, savedRecommendations, exchCounts] = await Promise.all([
    getDashboardCounts(ctx.business.id),
    getRecommendationCount(ctx.business.id),
    getExchangeDashboardCounts(ctx.business.id),
  ]);
  const displayName = ctx.profile?.full_name || user.email?.split("@")[0] || "there";
  const roleLabel = formatCapabilityLabel(
    ctx.business.is_producer,
    ctx.business.is_buyer
  );
  const materialsCount = ctx.privateDetails?.raw_materials_used.length ?? 0;
  const processesCount = ctx.privateDetails?.operational_processes.length ?? 0;
  const hasOperationalContext = materialsCount > 0 || processesCount > 0;
  const totalActivity =
    counts.wasteListings +
    counts.buyerRequirements +
    counts.exchangeRequests +
    counts.completedExchanges;

  const metricCards = [
    {
      label: "Waste Listings",
      value: counts.wasteListings,
      icon: Package,
      href: ctx.business.is_producer ? "/listings" : undefined,
      note: ctx.business.is_producer
        ? "Manage your supply listings"
        : "Producer capability disabled",
    },
    {
      label: "Buyer Requirements",
      value: counts.buyerRequirements,
      icon: ClipboardList,
      href: ctx.business.is_buyer ? "/requirements" : undefined,
      note: ctx.business.is_buyer
        ? "Manage your procurement demand"
        : "Buyer capability disabled",
    },
    {
      label: "Exchange Requests",
      value: counts.exchangeRequests,
      icon: ArrowLeftRight,
      href: "/exchanges",
      note: `${exchCounts.incomingPending} incoming · ${exchCounts.outgoingPending} outgoing pending`,
    },
    {
      label: "Completed Exchanges",
      value: counts.completedExchanges,
      icon: CheckCircle2,
      href: "/impact",
      note: `${exchCounts.activeAccepted} accepted active · view impact`,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome, ${displayName}`}
        description={`${ctx.business.name} · ${ctx.business.industry}`}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href="/profile" />}
            >
              <User />
              Personal Profile
            </Button>
            <Button
              variant="default"
              size="sm"
              nativeButton={false}
              render={<Link href="/settings/business" />}
            >
              <Building2 />
              Business Settings
            </Button>
          </>
        }
      />

      {params.welcome === "1" ? (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertDescription>
            Your business profile for <strong>{ctx.business.name}</strong> is
            ready. You can refine your public details and private operational
            context anytime from Business Settings.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Real authorized counts (zero fabricated metrics) */}
      <section aria-label="Workspace counts" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((item) => {
          const Icon = item.icon;
          const inner = (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {item.label}
                </p>
                <span className="flex size-8 items-center justify-center rounded-lg bg-surface-soft text-primary">
                  <Icon className="size-4" />
                </span>
              </div>
              <p className="mt-3 font-heading text-3xl font-bold tabular-nums text-forest">
                {item.value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{item.note}</p>
            </>
          );

          if (item.href) {
            return (
              <Link
                key={item.label}
                href={item.href}
                className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Card className="h-full p-5 transition-colors hover:border-border-strong">
                  {inner}
                </Card>
              </Link>
            );
          }

          return (
            <Card key={item.label} className="p-5">
              {inner}
            </Card>
          );
        })}
      </section>

      {/* Business profile status summary */}
      <section className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Business profile overview</CardTitle>
                <CardDescription>
                  Authoritative status from your PostgreSQL workspace.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="soft">{roleLabel}</Badge>
                <Badge
                  variant={ctx.business.is_published ? "success" : "neutral"}
                >
                  {ctx.business.is_published ? (
                    <>
                      <Globe2 className="size-3" /> Published
                    </>
                  ) : (
                    <>
                      <Lock className="size-3" /> Unpublished
                    </>
                  )}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">
                Classification &amp; location
              </p>
              <p className="mt-1.5 text-sm font-medium text-foreground">
                {ctx.business.industry} · {ctx.business.business_type}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {[ctx.business.city, ctx.business.state_region, ctx.business.country]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface-soft/50 p-4">
              <p className="flex items-center gap-1.5 text-xs font-medium text-forest">
                <Lock className="size-3 text-primary" />
                Private operational context
              </p>
              <p className="mt-1.5 text-sm font-medium text-foreground tabular-nums">
                {materialsCount} raw materials · {processesCount} processes
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Isolated from public marketplace profiles via RLS.
              </p>
            </div>
            {ctx.business.description ? (
              <p className="sm:col-span-2 text-sm leading-relaxed text-ink-secondary">
                {ctx.business.description}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="bg-surface-soft/60 border-border">
          <CardHeader>
            <CardTitle>Getting started</CardTitle>
            <CardDescription>
              Keep your operational profile complete for better discovery and matching.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
              <span className="text-forest">
                Account verified &amp; business onboarded ({roleLabel})
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className={
                  hasOperationalContext
                    ? "mt-0.5 size-4 shrink-0 text-success"
                    : "mt-0.5 size-4 shrink-0 text-muted-foreground/50"
                }
              />
              <span
                className={
                  hasOperationalContext ? "text-forest" : "text-ink-secondary"
                }
              >
                {hasOperationalContext
                  ? "Operational materials and processes recorded"
                  : "Add raw materials and processes in Business Settings"}
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Badge variant="neutral" className="mt-0.5 text-[0.65rem]">
                Role
              </Badge>
              <span className="text-xs text-ink-secondary">
                Your membership permission is{" "}
                <strong className="capitalize text-forest">
                  {ctx.membership.role}
                </strong>
                . Capabilities ({roleLabel}) control workspace tools; membership
                role controls edit permissions.
              </span>
            </div>
            {!hasOperationalContext ? (
              <Button
                variant="secondary"
                size="sm"
                className="mt-2 w-full"
                nativeButton={false}
                render={<Link href="/settings/business" />}
              >
                Complete operational context
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </section>

      {/* Role-aware Marketplace & Upcoming Capabilities */}
      <section className="space-y-4">
        <SectionHeader
          title="Workspace actions"
          description={
            savedRecommendations > 0
              ? `Launch marketplace, AI intelligence, procurement, and exchange workflows (${savedRecommendations} saved advisory recommendation${savedRecommendations === 1 ? "" : "s"}).`
              : "Launch marketplace, AI intelligence, procurement, and exchange workflows."
          }
        />
        <div className="grid gap-4 md:grid-cols-3">
          {ctx.business.is_producer ? (
            <>
              <ActionCard
                icon={<Package className="size-4" />}
                href="/listings/new"
                cta="Create listing"
                title="Create a waste listing"
                description="List available stock, MOQ, single shared unit, price, and free-text material details."
              />
              <ActionCard
                icon={<Sparkles className="size-4" />}
                href="/intelligence/discovery?mode=waste"
                cta="Discover waste"
                title="Discover valuable waste streams"
                description="Surface overlooked industrial by-products from your operational context and confirm drafts."
              />
              <ActionCard
                icon={<GitCompareArrows className="size-4" />}
                href="/intelligence/matches?mode=producer"
                cta="Find matching buyers"
                title="Match eligible buyers"
                description="Find active buyer requirements that fit your listing MOQ, unit, and unreserved stock."
              />
            </>
          ) : null}
          {ctx.business.is_buyer ? (
            <>
              <ActionCard
                icon={<ClipboardList className="size-4" />}
                href="/requirements/new"
                cta="Post requirement"
                title="Post a resource requirement"
                description="Publish required material, quantity, unit, intended application, and optional budget."
              />
              <ActionCard
                icon={<Sparkles className="size-4" />}
                href="/intelligence/discovery?mode=resources"
                cta="Discover resources"
                title="Discover secondary resources"
                description="Identify candidate industrial waste streams suited to your intended application."
              />
              <ActionCard
                icon={<Waypoints className="size-4" />}
                href="/intelligence/alternatives"
                cta="Explore alternatives"
                title="Explore material alternatives"
                description="Find functional substitutions with explicit trade-offs, limitations, and live supply."
              />
              <ActionCard
                icon={<GitCompareArrows className="size-4" />}
                href="/intelligence/matches?mode=buyer"
                cta="Find matching suppliers"
                title="Match eligible suppliers"
                description="Rank published supplier listings using semantic similarity and strict MOQ/stock checks."
              />
              <ActionCard
                icon={<Store className="size-4" />}
                href="/marketplace?view=supply"
                cta="Browse supply"
                title="Browse available resources"
                description="Search published waste listings with deterministic MOQ, stock, and unit checks."
              />
              <ActionCard
                icon={<Calculator className="size-4" />}
                href="/procurement/calculator"
                cta="Open calculator"
                title="Calculate procurement cost"
                description="Compute yield-adjusted gross quantity, landed cost, effective unit cost, and savings."
              />
              <ActionCard
                icon={<Scale className="size-4" />}
                href="/procurement/comparison"
                cta="Compare materials"
                title="Compare procurement options"
                description="Evaluate original materials against up to three alternatives across suitability and cost."
              />
            </>
          ) : null}
          <ActionCard
            icon={<ArrowLeftRight className="size-4" />}
            href="/exchanges"
            cta="Manage exchanges"
            title="Manage exchange requests"
            description="Review incoming or outgoing requests, track reserved stock, and complete exchanges atomically."
          />
        </div>
      </section>

      {totalActivity === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="size-5" />}
          title="No marketplace activity yet"
          description="Start by creating a waste listing, posting a buyer requirement, or browsing published supply and demand."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {ctx.business.is_producer ? (
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/listings/new" />}
                >
                  Create waste listing
                </Button>
              ) : null}
              {ctx.business.is_buyer ? (
                <Button
                  size="sm"
                  variant={ctx.business.is_producer ? "outline" : "default"}
                  nativeButton={false}
                  render={<Link href="/requirements/new" />}
                >
                  Post buyer requirement
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="secondary"
                nativeButton={false}
                render={<Link href="/marketplace" />}
              >
                Open marketplace
              </Button>
            </div>
          }
        />
      ) : null}
    </div>
  );
}

function ActionCard({
  icon,
  href,
  cta,
  title,
  description,
}: {
  icon: React.ReactNode;
  href: string;
  cta: string;
  title: string;
  description: string;
}) {
  return (
    <Card className="flex flex-col justify-between p-5 transition-colors hover:border-border-strong">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-surface-soft text-primary">
            {icon}
          </span>
          <Badge variant="success">Available</Badge>
        </div>
        <h3 className="mt-4 font-heading text-sm font-semibold text-forest">
          {title}
        </h3>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          {description}
        </p>
      </div>
      <div className="mt-4 pt-2">
        <Button
          size="sm"
          variant="outline"
          className="w-full"
          nativeButton={false}
          render={<Link href={href} />}
        >
          {cta}
        </Button>
      </div>
    </Card>
  );
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-14 w-64" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
          </div>
          <Skeleton className="h-56 rounded-xl" />
        </div>
      }
    >
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}
