import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { MatchesClient } from "@/features/intelligence/matches-client";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import { getMyListings, getMyRequirements } from "@/lib/db/marketplace";
import { getBusinessEmbeddingCoverage } from "@/server/services/embeddings";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

export const metadata: Metadata = {
  title: "Smart Matches",
};

async function MatchesContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/intelligence/matches");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const supabase = await createClient();
  const [requirements, listings, coverage] = await Promise.all([
    ctx.business.is_buyer
      ? getMyRequirements(ctx.business.id)
      : Promise.resolve([]),
    ctx.business.is_producer
      ? getMyListings(ctx.business.id)
      : Promise.resolve([]),
    getBusinessEmbeddingCoverage(supabase, ctx.business.id),
  ]);

  const initialMode: "buyer" | "producer" =
    params.mode === "producer" && ctx.business.is_producer
      ? "producer"
      : params.mode === "buyer" && ctx.business.is_buyer
        ? "buyer"
        : ctx.business.is_buyer
          ? "buyer"
          : "producer";

  return (
    <MatchesClient
      isProducer={ctx.business.is_producer}
      isBuyer={ctx.business.is_buyer}
      initialMode={initialMode}
      requirements={requirements.map((r) => ({
        id: r.id,
        title: r.title,
        requested_material: r.requested_material,
        required_quantity: r.required_quantity,
        unit: r.unit,
        status: r.status,
      }))}
      listings={listings.map((l) => ({
        id: l.id,
        title: l.title,
        material_name: l.material_name,
        unreserved_quantity: l.unreserved_quantity,
        available_quantity: l.available_quantity,
        reserved_quantity: l.reserved_quantity,
        minimum_order_quantity: l.minimum_order_quantity,
        unit: l.unit,
        status: l.status,
      }))}
      initialCoverage={coverage}
    />
  );
}

export default function SmartMatchesPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Matches"
        description="Semantic similarity paired with strict deterministic MOQ, unreserved stock, unit compatibility, and currency checks."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <MatchesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
