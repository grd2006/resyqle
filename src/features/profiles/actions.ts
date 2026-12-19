"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  businessProfileUpdateSchema,
  capabilityChoiceToFlags,
  parseListInput,
} from "@/lib/validation/business";
import { personalProfileSchema } from "@/lib/validation/business";

export interface ProfileActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

function collectErrors(
  issues: { path: PropertyKey[]; message: string }[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export async function updatePersonalProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    jobTitle: String(formData.get("jobTitle") ?? ""),
    phone: String(formData.get("phone") ?? ""),
  };

  const parsed = personalProfileSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: collectErrors(parsed.error.issues),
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
    };
  }

  // Explicitly scoped to `user.id`; RLS also enforces `id = auth.uid()`.
  const { error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        full_name: parsed.data.fullName,
        job_title: parsed.data.jobTitle || null,
        phone: parsed.data.phone || null,
      },
      { onConflict: "id" }
    )
    .select("id")
    .single();

  if (error) {
    return {
      status: "error",
      message: "Unable to save your profile right now. Please try again.",
    };
  }

  revalidatePath("/profile");
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Personal profile updated.",
  };
}

export async function updateBusinessProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const businessId = String(formData.get("businessId") ?? "");

  const raw = {
    roleChoice: String(formData.get("roleChoice") ?? ""),
    name: String(formData.get("name") ?? ""),
    industry: String(formData.get("industry") ?? ""),
    customIndustry: String(formData.get("customIndustry") ?? ""),
    businessType: String(formData.get("businessType") ?? ""),
    description: String(formData.get("description") ?? ""),
    city: String(formData.get("city") ?? ""),
    stateRegion: String(formData.get("stateRegion") ?? ""),
    country: String(formData.get("country") ?? ""),
    postalCode: String(formData.get("postalCode") ?? ""),
    websiteUrl: String(formData.get("websiteUrl") ?? ""),
    rawMaterialsText: String(formData.get("rawMaterialsText") ?? ""),
    operationalProcessesText: String(
      formData.get("operationalProcessesText") ?? ""
    ),
    operationalNotes: String(formData.get("operationalNotes") ?? ""),
    contactEmail: String(formData.get("contactEmail") ?? ""),
    contactPhone: String(formData.get("contactPhone") ?? ""),
    streetAddress: String(formData.get("streetAddress") ?? ""),
    isPublished: formData.get("isPublished") === "on",
  };

  const parsed = businessProfileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please review the highlighted fields.",
      fieldErrors: collectErrors(parsed.error.issues),
    };
  }

  if (!businessId) {
    return { status: "error", message: "Missing business identifier." };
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
    };
  }

  // Server-side membership & role check (in addition to PostgreSQL RLS).
  const { data: membership, error: memberError } = await supabase
    .from("business_members")
    .select("role")
    .eq("business_id", businessId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    memberError ||
    !membership ||
    (membership.role !== "owner" && membership.role !== "admin")
  ) {
    return {
      status: "error",
      message:
        "Only business owners and admins are permitted to edit the business profile.",
    };
  }

  const data = parsed.data;
  const resolvedIndustry =
    data.industry === "Other"
      ? (data.customIndustry ?? "Other").trim()
      : data.industry;
  const { is_producer, is_buyer } = capabilityChoiceToFlags(data.roleChoice);

  const [publicRes, privateRes] = await Promise.all([
    supabase
      .from("businesses")
      .update({
        name: data.name,
        industry: resolvedIndustry,
        business_type: data.businessType,
        description: data.description || null,
        is_producer,
        is_buyer,
        city: data.city || null,
        state_region: data.stateRegion || null,
        country: data.country,
        postal_code: data.postalCode || null,
        is_published: data.isPublished,
      })
      .eq("id", businessId)
      .select("id")
      .single(),
    supabase
      .from("business_private_details")
      .upsert(
        {
          business_id: businessId,
          contact_email: data.contactEmail || null,
          contact_phone: data.contactPhone || null,
          website_url: data.websiteUrl || null,
          street_address: data.streetAddress || null,
          raw_materials_used: parseListInput(data.rawMaterialsText ?? ""),
          operational_processes: parseListInput(
            data.operationalProcessesText ?? ""
          ),
          operational_notes: data.operationalNotes || null,
        },
        { onConflict: "business_id" }
      )
      .select("business_id")
      .single(),
  ]);

  if (publicRes.error || privateRes.error) {
    return {
      status: "error",
      message:
        "Unable to save business profile changes right now. Please try again.",
    };
  }

  revalidatePath("/settings/business");
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Business profile updated.",
  };
}
