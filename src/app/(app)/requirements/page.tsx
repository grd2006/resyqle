import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { RequirementStatusBadge } from "@/features/marketplace/status-badge";
import { RequirementRowActions } from "@/features/requirements/requirement-row-actions";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getMyRequirements } from "@/lib/db/marketplace";
import {
  REQUIREMENT_STATUSES,
  formatMoney,
  formatQuantity,
  sanitizeSearchQuery,
} from "@/lib/validation/marketplace";

export const metadata: Metadata = {
  title: "My Requirements",
};

async function MyRequirementsContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/requirements");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  if (!ctx.business.is_buyer) {
    return (
      <Alert variant="warning">
        <AlertDescription>
          Buyer requirement management is available to businesses with the
          Resource Buyer capability. Update your business role in{" "}
          <Link
            href="/settings/business"
            className="font-semibold underline underline-offset-4"
          >
            Business Settings
          </Link>
          .
        </AlertDescription>
      </Alert>
    );
  }

  const q = sanitizeSearchQuery(params.q);
  const status = typeof params.status === "string" ? params.status : "";
  const requirements = await getMyRequirements(ctx.business.id, { q, status });
  const canDelete =
    ctx.membership.role === "owner" || ctx.membership.role === "admin";

  return (
    <div className="space-y-6">
      <PageHeader
        title="My requirements"
        description={`Manage procurement requirements for ${ctx.business.name}. Published requirements appear on the reverse marketplace.`}
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/requirements/new" />}
          >
            <Plus />
            New requirement
          </Button>
        }
      />

      <form
        method="GET"
        action="/requirements"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Search by title, desired material, or application..."
            className="pl-9"
          />
        </div>
        <div className="sm:w-48">
          <Select name="status" defaultValue={status} aria-label="Filter by status">
            <option value="">All statuses</option>
            {REQUIREMENT_STATUSES.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s === "active"
                  ? "Published"
                  : s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button type="submit" variant="secondary" size="sm">
            Filter
          </Button>
          {q || status ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              nativeButton={false}
              render={<Link href="/requirements" />}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </form>

      {requirements.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-5" />}
          title={
            q || status
              ? "No matching requirements"
              : "No buyer requirements yet"
          }
          description={
            q || status
              ? "Try adjusting your search query or status filter."
              : "Post your first material requirement so waste producers can discover your demand."
          }
          action={
            q || status ? (
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href="/requirements" />}
              >
                Clear filters
              </Button>
            ) : (
              <Button
                nativeButton={false}
                render={<Link href="/requirements/new" />}
              >
                <Plus />
                Post requirement
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-border bg-surface-secondary/70 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Requirement</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Intended application</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3 text-right">Target / Budget</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {requirements.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-surface-secondary/35"
                  >
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/marketplace/requirements/${item.id}`}
                        className="font-medium text-forest hover:text-primary hover:underline"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {item.requested_material}
                        {item.material_category
                          ? ` · ${item.material_category}`
                          : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <RequirementStatusBadge status={item.status} />
                    </td>
                    <td className="max-w-56 truncate px-4 py-3.5 text-xs text-ink-secondary">
                      {item.intended_application}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums font-medium text-forest whitespace-nowrap">
                      {formatQuantity(item.required_quantity, item.unit)}
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-xs text-foreground whitespace-nowrap">
                      {item.target_price_per_unit !== null ? (
                        <div>
                          {formatMoney(
                            item.target_price_per_unit,
                            item.currency
                          )}
                          /{item.unit}
                        </div>
                      ) : null}
                      {item.max_total_budget !== null ? (
                        <div className="text-muted-foreground">
                          Max {formatMoney(item.max_total_budget, item.currency)}
                        </div>
                      ) : item.target_price_per_unit === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end">
                        <RequirementRowActions
                          requirementId={item.id}
                          title={item.title}
                          status={item.status}
                          canDelete={canDelete}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export default function RequirementsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <MyRequirementsContent searchParams={searchParams} />
    </Suspense>
  );
}
