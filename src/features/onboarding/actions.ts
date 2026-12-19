"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getUserBusinessMemberships } from "@/lib/db/queries";
import {
  businessOnboardingSchema,
  capabilityChoiceToFlags,
  parseListInput,
  slugifyBusinessName,
  type BusinessOnboardingInput,
} from "@/lib/validation/business";

export type OnboardingActionResult =
  | {
      status: "success";
      redirectTo: string;
    }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string>;
      partialBusinessId?: string;
      redirectTo?: string;
    };

export async function completeOnboardingAction(
  input: BusinessOnboardingInput
): Promise<OnboardingActionResult> {
  const parsed = businessOnboardingSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      status: "error",
      message: "Please review the highlighted fields before completing setup.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      status: "error",
      message: "Your session has expired. Please sign in again.",
      redirectTo: "/login?next=/onboarding",
    };
  }

  // Guard against duplicate business creation from repeated submissions or retries.
  const existingMemberships = await getUserBusinessMemberships(user.id);
  if (existingMemberships.length > 0) {
    revalidatePath("/dashboard");
    revalidatePath("/settings/business");
    return {
      status: "success",
      redirectTo: "/dashboard",
    };
  }

  const data = parsed.data;
  const resolvedIndustry =
    data.industry === "Other"
      ? (data.customIndustry ?? "Other").trim()
      : data.industry;
  const { is_producer, is_buyer } = capabilityChoiceToFlags(data.roleChoice);
  const baseSlug = slugifyBusinessName(data.name);

  let businessId: string | null = null;
  let lastRpcError: { code?: string; message?: string } | null = null;

  // Retry slug generation safely if a unique slug collision occurs.
  for (let attempt = 0; attempt < 3; attempt++) {
    const slug =
      attempt === 0
        ? baseSlug
        : `${baseSlug}-${crypto.randomBytes(2).toString("hex")}`;

    const rpcRes = await supabase.rpc("create_business_with_owner", {
      p_name: data.name,
      p_slug: slug,
      p_industry: resolvedIndustry,
      p_business_type: data.businessType,
      p_country: data.country,
      p_is_producer: is_producer,
      p_is_buyer: is_buyer,
      p_description: data.description || undefined,
      p_city: data.city || undefined,
      p_state_region: data.stateRegion || undefined,
    });

    if (!rpcRes.error && rpcRes.data) {
      businessId = rpcRes.data;
      break;
    }

    lastRpcError = rpcRes.error;
    if (rpcRes.error?.code !== "23505") {
      break;
    }
  }

  if (!businessId) {
    return {
      status: "error",
      message:
        lastRpcError?.code === "23505"
          ? "Could not assign a unique business identifier. Please try again."
          : "Unable to create your business profile right now. Please try again.",
    };
  }

  // Persist optional public location postal_code and publication choice (only
  // non-restricted public columns).
  const publicPatch: {
    postal_code?: string | null;
    is_published?: boolean;
  } = {};
  if (data.postalCode) {
    publicPatch.postal_code = data.postalCode;
  }
  if (!data.publishProfile) {
    publicPatch.is_published = false;
  }

  const privatePatch = {
    contact_email: data.contactEmail || null,
    contact_phone: data.contactPhone || null,
    website_url: data.websiteUrl || null,
    street_address: data.streetAddress || null,
    raw_materials_used: parseListInput(data.rawMaterialsText ?? ""),
    operational_processes: parseListInput(data.operationalProcessesText ?? ""),
    operational_notes: data.operationalNotes || null,
  };

  const [publicUpdateRes, privateUpdateRes] = await Promise.all([
    Object.keys(publicPatch).length > 0
      ? supabase
          .from("businesses")
          .update(publicPatch)
          .eq("id", businessId)
          .select("id")
          .single()
      : Promise.resolve({ error: null }),
    supabase
      .from("business_private_details")
      .update(privatePatch)
      .eq("business_id", businessId)
      .select("business_id")
      .single(),
  ]);

  if (publicUpdateRes.error || privateUpdateRes.error) {
    return {
      status: "error",
      message:
        "Your business was created, but some optional details could not be saved. You can finish updating them in Business Settings.",
      partialBusinessId: businessId,
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/settings/business");
  return {
    status: "success",
    redirectTo: "/dashboard?welcome=1",
  };
}
