import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { PersonalProfileForm } from "@/features/profiles/profile-forms";
import { getAuthenticatedUser, getUserProfile } from "@/lib/db/queries";

export const metadata: Metadata = {
  title: "Personal Profile",
};

async function ProfileContent() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  const profile = await getUserProfile(user.id);

  return (
    <PersonalProfileForm
      email={user.email ?? ""}
      fullName={profile?.full_name ?? ""}
      jobTitle={profile?.job_title ?? ""}
      phone={profile?.phone ?? ""}
    />
  );
}

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Personal profile"
        description="Manage your private contact details tied to your Resyqle login."
      />
      <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
        <ProfileContent />
      </Suspense>
    </div>
  );
}
