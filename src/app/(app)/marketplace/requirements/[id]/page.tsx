import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Building2, Calculator, Info, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { RequirementStatusBadge } from "@/features/marketplace/status-badge";
import { RequirementRowActions } from "@/features/requirements/requirement-row-actions";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getPublicRequirementDetail } from "@/lib/db/marketplace";
import { formatMoney, formatQuantity } from "@/lib/validation/marketplace";

export const metadata: Metadata = {
  title: "Requirement Details",
};

async function RequirementDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getAuthenticatedUser();
  if (!user) redirect(`/login?next=/marketplace/requirements/${id}`);

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const req = await getPublicRequirementDetail(id);
  if (!req) {
    notFound();
  }

  const isOwner = req.business_id === ctx.business.id;
  const canDelete =
    isOwner &&
    (ctx.membership.role === "owner" || ctx.membership.role === "admin");
  const location = [req.city, req.state_region, req.country]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href="/marketplace?view=demand" />}
        >
          <ArrowLeft className="size-4" />
          Back to buyer demand
        </Button>

        {isOwner ? (
          <RequirementRowActions
            requirementId={req.id}
            title={req.title}
            status={req.status}
            canDelete={canDelete}
            redirectAfterDelete
          />
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">
                  {req.material_category ?? "General"}
                </Badge>
                <RequirementStatusBadge status={req.status} />
                {isOwner ? <Badge variant="soft">Your requirement</Badge> : null}
              </div>
              <CardTitle className="mt-2 font-heading text-2xl font-bold text-forest">
                {req.title}
              </CardTitle>
              <CardDescription className="text-sm font-medium text-ink-secondary">
                Seeking: {req.requested_material}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Intended application
                </h2>
                <p className="mt-1.5 text-sm font-medium text-forest">
                  {req.intended_application}
                </p>
              </div>

              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Requirement description
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-foreground">
                  {req.description}
                </p>
              </div>

              {req.acceptable_alternatives.length > 0 ? (
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Acceptable alternatives
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {req.acceptable_alternatives.map((alt) => (
                      <Badge key={alt} variant="soft">
                        {alt}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-6">
            <p className="text-xs font-medium text-muted-foreground">
              Required quantity
            </p>
            <p className="mt-1 font-heading text-3xl font-bold tabular-nums text-forest">
              {formatQuantity(req.required_quantity, req.unit)}
            </p>

            <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Target price</dt>
                <dd className="font-medium tabular-nums text-foreground">
                  {req.target_price_per_unit !== null
                    ? `${formatMoney(req.target_price_per_unit, req.currency)}/${req.unit}`
                    : "Open"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Max total budget</dt>
                <dd className="font-medium tabular-nums text-foreground">
                  {req.max_total_budget !== null
                    ? formatMoney(req.max_total_budget, req.currency)
                    : "Not specified"}
                </dd>
              </div>
              {req.max_distance_km !== null ? (
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Max distance</dt>
                  <dd className="tabular-nums text-foreground">
                    {req.max_distance_km.toLocaleString("en-US")} km
                  </dd>
                </div>
              ) : null}
              <div className="flex items-start justify-between gap-3">
                <dt className="text-muted-foreground">Delivery region</dt>
                <dd className="inline-flex items-center gap-1 text-right text-foreground">
                  <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                  <span>{location}</span>
                </dd>
              </div>
            </dl>

            {isOwner && ctx.business.is_buyer ? (
              <div className="mt-5 border-t border-border pt-4">
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  nativeButton={false}
                  render={
                    <Link href={`/procurement/calculator?requirement=${req.id}`} />
                  }
                >
                  <Calculator className="size-3.5" />
                  Calculate procurement cost
                </Button>
              </div>
            ) : null}

            <Alert variant="default" className="mt-5 text-xs">
              <Info />
              <AlertDescription>
                {isOwner
                  ? "Use the controls above to edit, pause, or archive this requirement."
                  : "Intelligent matching and exchange workflows are coming soon. Private buyer benchmarks are never exposed."}
              </AlertDescription>
            </Alert>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Building2 className="size-3.5" />
              Buyer business
            </div>
            <p className="mt-2 font-heading text-base font-semibold text-forest">
              {req.business?.name ?? "Registered Buyer"}
            </p>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {req.business?.industry}
              {req.business?.business_type
                ? ` · ${req.business.business_type}`
                : ""}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Private contact details and procurement benchmarks remain
              protected.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function MarketplaceRequirementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-9 w-44" />
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-80 rounded-xl lg:col-span-2" />
            <Skeleton className="h-80 rounded-xl" />
          </div>
        </div>
      }
    >
      <RequirementDetailContent params={params} />
    </Suspense>
  );
}
