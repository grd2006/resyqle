"use client";

import * as React from "react";
import { useActionState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Globe2,
  Lock,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FieldError } from "@/components/shared/form-error";
import { useToast } from "@/components/shared/toast";
import {
  BUSINESS_TYPE_OPTIONS,
  INDUSTRY_OPTIONS,
  flagsToCapabilityChoice,
} from "@/lib/validation/business";
import {
  updateBusinessProfileAction,
  updatePersonalProfileAction,
  type ProfileActionState,
} from "./actions";

const initialState: ProfileActionState = { status: "idle" };

export function PersonalProfileForm({
  email,
  fullName,
  jobTitle,
  phone,
}: {
  email: string;
  fullName: string;
  jobTitle: string;
  phone: string;
}) {
  const { toast } = useToast();
  const [state, action, isPending] = useActionState(
    updatePersonalProfileAction,
    initialState
  );

  React.useEffect(() => {
    if (state.status === "success" && state.message) {
      toast({ title: state.message, variant: "success" });
    } else if (state.status === "error" && state.message) {
      toast({ title: state.message, variant: "error" });
    }
  }, [state, toast]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Personal details</CardTitle>
        <CardDescription>
          Private account information associated with your login. Only you can
          view or edit these fields.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} className="space-y-5" noValidate>
          {state.status === "error" && state.message ? (
            <Alert variant="error">
              <AlertCircle />
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          ) : null}
          {state.status === "success" && state.message ? (
            <Alert variant="success">
              <CheckCircle2 />
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pp-email">Email address</Label>
              <Input
                id="pp-email"
                type="email"
                value={email}
                disabled
                readOnly
              />
              <p className="text-xs text-muted-foreground">
                Email changes are not enabled in this phase.
              </p>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pp-name">Full name *</Label>
              <Input
                id="pp-name"
                name="fullName"
                defaultValue={fullName}
                required
                aria-invalid={Boolean(state.fieldErrors?.fullName)}
              />
              <FieldError message={state.fieldErrors?.fullName} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pp-title">Job title</Label>
              <Input
                id="pp-title"
                name="jobTitle"
                defaultValue={jobTitle}
                placeholder="e.g., Procurement Manager"
              />
              <FieldError message={state.fieldErrors?.jobTitle} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pp-phone">Direct phone</Label>
              <Input
                id="pp-phone"
                name="phone"
                type="tel"
                defaultValue={phone}
                placeholder="Optional"
              />
              <FieldError message={state.fieldErrors?.phone} />
            </div>
          </div>

          <div className="flex justify-end border-t border-border pt-4">
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  Saving...
                </>
              ) : (
                "Save personal profile"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export interface BusinessFormData {
  id: string;
  name: string;
  slug: string;
  industry: string;
  businessType: string;
  description: string;
  isProducer: boolean;
  isBuyer: boolean;
  city: string;
  stateRegion: string;
  country: string;
  postalCode: string;
  isPublished: boolean;
  websiteUrl: string;
  contactEmail: string;
  contactPhone: string;
  streetAddress: string;
  rawMaterialsText: string;
  operationalProcessesText: string;
  operationalNotes: string;
  canEdit: boolean;
  memberRole: "owner" | "admin" | "member";
}

export function BusinessProfileForm({ data }: { data: BusinessFormData }) {
  const { toast } = useToast();
  const [state, action, isPending] = useActionState(
    updateBusinessProfileAction,
    initialState
  );

  const isKnownIndustry = (INDUSTRY_OPTIONS as readonly string[]).includes(
    data.industry
  );
  const [industryChoice, setIndustryChoice] = React.useState(
    isKnownIndustry ? data.industry : "Other"
  );

  React.useEffect(() => {
    if (state.status === "success" && state.message) {
      toast({ title: state.message, variant: "success" });
    } else if (state.status === "error" && state.message) {
      toast({ title: state.message, variant: "error" });
    }
  }, [state, toast]);

  const roleDefault = flagsToCapabilityChoice(data.isProducer, data.isBuyer);
  const disabled = !data.canEdit;

  return (
    <form action={action} className="space-y-6" noValidate>
      <input type="hidden" name="businessId" value={data.id} />

      {!data.canEdit ? (
        <Alert variant="warning">
          <ShieldAlert />
          <AlertDescription>
            Your membership role is{" "}
            <strong className="capitalize">{data.memberRole}</strong>. You can
            view your business profile, but only business owners and admins can
            save changes.
          </AlertDescription>
        </Alert>
      ) : null}

      {state.status === "error" && state.message ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}
      {state.status === "success" && state.message ? (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      ) : null}

      {/* Public Marketplace Profile */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Globe2 className="size-4 text-primary" />
                Public business profile
              </CardTitle>
              <CardDescription className="mt-1">
                Visible to other authenticated businesses when published. Never
                includes private contact or process details.
              </CardDescription>
            </div>
            <Badge variant={data.isPublished ? "success" : "neutral"}>
              {data.isPublished ? "Published" : "Unpublished"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bp-name">Business name *</Label>
              <Input
                id="bp-name"
                name="name"
                defaultValue={data.name}
                disabled={disabled}
                required
                aria-invalid={Boolean(state.fieldErrors?.name)}
              />
              <p className="text-xs text-muted-foreground">
                Public identifier:{" "}
                <code className="rounded bg-surface-secondary px-1.5 py-0.5 font-mono text-[0.7rem] text-forest">
                  {data.slug}
                </code>
              </p>
              <FieldError message={state.fieldErrors?.name} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bp-role">Marketplace role *</Label>
              <Select
                id="bp-role"
                name="roleChoice"
                defaultValue={roleDefault}
                disabled={disabled}
              >
                <option value="producer">Waste Producer</option>
                <option value="buyer">Resource Buyer</option>
                <option value="both">Both Producer &amp; Buyer</option>
              </Select>
              <FieldError message={state.fieldErrors?.roleChoice} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bp-industry">Industry *</Label>
              <Select
                id="bp-industry"
                name="industry"
                value={industryChoice}
                onChange={(e) => setIndustryChoice(e.target.value)}
                disabled={disabled}
              >
                {INDUSTRY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
              <FieldError message={state.fieldErrors?.industry} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bp-type">Business type *</Label>
              <Select
                id="bp-type"
                name="businessType"
                defaultValue={data.businessType}
                disabled={disabled}
              >
                {BUSINESS_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </Select>
              <FieldError message={state.fieldErrors?.businessType} />
            </div>

            {industryChoice === "Other" ? (
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bp-custom-industry">Specify industry *</Label>
                <Input
                  id="bp-custom-industry"
                  name="customIndustry"
                  defaultValue={isKnownIndustry ? "" : data.industry}
                  disabled={disabled}
                />
                <FieldError message={state.fieldErrors?.customIndustry} />
              </div>
            ) : null}

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bp-desc">Public description</Label>
              <Textarea
                id="bp-desc"
                name="description"
                rows={3}
                defaultValue={data.description}
                disabled={disabled}
              />
              <FieldError message={state.fieldErrors?.description} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bp-city">City</Label>
              <Input
                id="bp-city"
                name="city"
                defaultValue={data.city}
                disabled={disabled}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bp-state">State / Region</Label>
              <Input
                id="bp-state"
                name="stateRegion"
                defaultValue={data.stateRegion}
                disabled={disabled}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bp-country">Country *</Label>
              <Input
                id="bp-country"
                name="country"
                defaultValue={data.country}
                disabled={disabled}
                required
              />
              <FieldError message={state.fieldErrors?.country} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bp-postal">Postal code</Label>
              <Input
                id="bp-postal"
                name="postalCode"
                defaultValue={data.postalCode}
                disabled={disabled}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface-secondary/50 p-3.5 text-sm">
            <Checkbox
              name="isPublished"
              defaultChecked={data.isPublished}
              disabled={disabled}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium text-foreground">
                Publish public business profile
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                When enabled, other authenticated businesses can see the public
                fields above once marketplace browsing launches.
              </span>
            </span>
          </label>
        </CardContent>
      </Card>

      {/* Private Contact & Operational Details */}
      <Card className="border-border-strong/70 bg-surface-soft/30">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Lock className="size-4 text-primary" />
                Private contact &amp; operational details
              </CardTitle>
              <CardDescription className="mt-1">
                Stored in <code className="font-mono text-xs">business_private_details</code>{" "}
                and strictly isolated by PostgreSQL RLS to members of your
                business only.
              </CardDescription>
            </div>
            <Badge variant="soft">Private only</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="bp-email">Contact email</Label>
              <Input
                id="bp-email"
                name="contactEmail"
                type="email"
                defaultValue={data.contactEmail}
                disabled={disabled}
              />
              <FieldError message={state.fieldErrors?.contactEmail} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bp-phone">Contact phone</Label>
              <Input
                id="bp-phone"
                name="contactPhone"
                type="tel"
                defaultValue={data.contactPhone}
                disabled={disabled}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bp-website">Website URL</Label>
              <Input
                id="bp-website"
                name="websiteUrl"
                type="url"
                defaultValue={data.websiteUrl}
                disabled={disabled}
                placeholder="https://company.example"
              />
              <FieldError message={state.fieldErrors?.websiteUrl} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bp-address">Street address</Label>
              <Input
                id="bp-address"
                name="streetAddress"
                defaultValue={data.streetAddress}
                disabled={disabled}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bp-materials">
                Raw materials used (comma or newline separated)
              </Label>
              <Textarea
                id="bp-materials"
                name="rawMaterialsText"
                rows={3}
                defaultValue={data.rawMaterialsText}
                disabled={disabled}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bp-processes">
                Manufacturing / operational processes (comma or newline
                separated)
              </Label>
              <Textarea
                id="bp-processes"
                name="operationalProcessesText"
                rows={3}
                defaultValue={data.operationalProcessesText}
                disabled={disabled}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bp-notes">Operational notes &amp; activities</Label>
              <Textarea
                id="bp-notes"
                name="operationalNotes"
                rows={3}
                defaultValue={data.operationalNotes}
                disabled={disabled}
              />
            </div>
          </div>

          {data.canEdit ? (
            <div className="flex justify-end border-t border-border pt-4">
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Saving changes...
                  </>
                ) : (
                  "Save business profile"
                )}
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </form>
  );
}
