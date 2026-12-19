import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { BusinessProfileForm } from "@/features/profiles/profile-forms";
import {
  getActiveBusinessContext,
  getAuthenticatedUser,
} from "@/lib/db/queries";

export const metadata: Metadata = {
  title: "Business Profile",
};

async function BusinessSettingsContent() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const ctx = await getActiveBusinessContext(user.id, user.email ?? "");
  if (!ctx) redirect("/onboarding");

  const canEdit =
    ctx.membership.role === "owner" || ctx.membership.role === "admin";

  return (
    <BusinessProfileForm
      data={{
        id: ctx.business.id,
        name: ctx.business.name,
        slug: ctx.business.slug,
        industry: ctx.business.industry,
        businessType: ctx.business.business_type,
        description: ctx.business.description ?? "",
        isProducer: ctx.business.is_producer,
        isBuyer: ctx.business.is_buyer,
        city: ctx.business.city ?? "",
        stateRegion: ctx.business.state_region ?? "",
        country: ctx.business.country,
        postalCode: ctx.business.postal_code ?? "",
        isPublished: ctx.business.is_published,
        websiteUrl: ctx.privateDetails?.website_url ?? "",
        contactEmail: ctx.privateDetails?.contact_email ?? "",
        contactPhone: ctx.privateDetails?.contact_phone ?? "",
        streetAddress: ctx.privateDetails?.street_address ?? "",
        rawMaterialsText: (ctx.privateDetails?.raw_materials_used ?? []).join(
          "\n"
        ),
        operationalProcessesText: (
          ctx.privateDetails?.operational_processes ?? []
        ).join("\n"),
        operationalNotes: ctx.privateDetails?.operational_notes ?? "",
        canEdit,
        memberRole: ctx.membership.role,
      }}
    />
  );
}

export default function BusinessSettingsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Business profile"
        description="Manage public marketplace identity separately from private contact and operational context."
      />
      <Suspense fallback={<Skeleton className="h-[520px] w-full rounded-xl" />}>
        <BusinessSettingsContent />
      </Suspense>
    </div>
  );
}
