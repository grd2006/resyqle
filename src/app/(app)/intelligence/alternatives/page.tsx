import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { AlternativesClient } from "@/features/intelligence/alternatives-client";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";
import {
  getMyRequirements,
  WASTE_LISTING_COLUMNS,
} from "@/lib/db/marketplace";
import { getRecentRecommendations } from "@/lib/db/intelligence";
import { createClient } from "@/lib/supabase/server";
import type { SubstitutionAlternative } from "@/lib/ai/schemas";

export const maxDuration = 60;

export const metadata: Metadata = {
  title: "Material Alternatives",
};

async function AlternativesContent() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/intelligence/alternatives");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  if (!ctx.business.is_buyer) {
    return (
      <Alert variant="warning">
        <AlertDescription>
          Enable Resource Buyer capability in{" "}
          <Link
            href="/settings/business"
            className="font-semibold underline underline-offset-4"
          >
            Business Settings
          </Link>{" "}
          to explore material alternatives.
        </AlertDescription>
      </Alert>
    );
  }

  const supabase = await createClient();
  const [requirements, refListingsRes, historyRows] = await Promise.all([
    getMyRequirements(ctx.business.id),
    supabase
      .from("waste_listings")
      .select(WASTE_LISTING_COLUMNS)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(30),
    getRecentRecommendations(ctx.business.id, "material_substitution", 18),
  ]);

  const refListings = (refListingsRes.data ?? []).map((l) => ({
    id: l.id,
    title: l.title,
    material_name: l.material_name,
  }));

  return (
    <AlternativesClient
      buyerRequirements={requirements.map((r) => ({
        id: r.id,
        title: r.title,
        requested_material: r.requested_material,
        intended_application: r.intended_application,
        description: r.description,
        required_quantity: r.required_quantity,
        unit: r.unit,
        target_price_per_unit: r.target_price_per_unit,
        currency: r.currency,
      }))}
      referenceListings={refListings}
      initialHistory={historyRows.map((row) => {
        const payload = row.payload as unknown as SubstitutionAlternative & {
          safetyCriticalNotice?: string;
        };
        return {
          id: row.id,
          status: row.status,
          modelId: row.model_id,
          createdAt: row.created_at,
          alternative: payload,
          safetyCriticalNotice:
            payload.safetyCriticalNotice ??
            "All suggested alternatives require technical evaluation and testing before production use.",
          convertedRequirementId: row.converted_requirement_id,
        };
      })}
    />
  );
}

export default function AlternativesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Material Alternatives"
        description="Explore functional material substitutions with explicit trade-offs, limitations, and live marketplace availability."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <AlternativesContent />
      </Suspense>
    </div>
  );
}
