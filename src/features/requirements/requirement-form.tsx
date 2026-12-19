"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FieldError } from "@/components/shared/form-error";
import { useToast } from "@/components/shared/toast";
import { MeasurementUnitSelect } from "@/features/marketplace/status-badge";
import type { MeasurementUnit } from "@/lib/domain/units";
import {
  CURRENCY_OPTIONS,
  MATERIAL_CATEGORIES,
  buyerRequirementFormSchema,
  type BuyerRequirementFormInput,
} from "@/lib/validation/marketplace";
import {
  createRequirementAction,
  updateRequirementAction,
} from "./actions";

export function RequirementForm({
  mode,
  requirementId,
  initialValues,
  businessPublished = true,
}: {
  mode: "create" | "edit";
  requirementId?: string;
  initialValues: BuyerRequirementFormInput;
  businessPublished?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const submittedRef = React.useRef(false);

  const [values, setValues] =
    React.useState<BuyerRequirementFormInput>(initialValues);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  function setField<K extends keyof BuyerRequirementFormInput>(
    key: K,
    val: BuyerRequirementFormInput[K]
  ) {
    setValues((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  async function submitWithStatus(targetStatus: "draft" | "active" | "paused") {
    if (submittedRef.current || isPending) return;
    const candidate: BuyerRequirementFormInput = {
      ...values,
      status: targetStatus,
    };

    const parsed = buyerRequirementFormSchema.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      setFormError("Please fix the highlighted fields.");
      return;
    }

    submittedRef.current = true;
    setIsPending(true);
    setFormError(null);
    setErrors({});

    try {
      const res =
        mode === "create"
          ? await createRequirementAction(candidate)
          : await updateRequirementAction(requirementId!, candidate);

      if (res.status === "success") {
        toast({ title: res.message, variant: "success" });
        if (res.redirectTo) {
          router.replace(res.redirectTo);
          router.refresh();
          return;
        }
        submittedRef.current = false;
        setIsPending(false);
        return;
      }

      if (res.redirectTo) {
        router.replace(res.redirectTo);
        return;
      }

      setFormError(res.message);
      if (res.fieldErrors) setErrors(res.fieldErrors);
      toast({ title: res.message, variant: "error" });
      submittedRef.current = false;
      setIsPending(false);
    } catch {
      setFormError(
        "A network error occurred while saving. Your entered details are preserved — please try again."
      );
      submittedRef.current = false;
      setIsPending(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submitWithStatus(values.status);
      }}
      noValidate
      className="space-y-6"
    >
      {!businessPublished ? (
        <Alert variant="warning">
          <Info />
          <AlertDescription>
            Your business profile is currently unpublished. You can still manage
            requirements, but producers will not see published demand until your
            profile is published in{" "}
            <Link
              href="/settings/business"
              className="font-semibold underline underline-offset-4"
            >
              Business Settings
            </Link>
            .
          </AlertDescription>
        </Alert>
      ) : null}

      {formError ? (
        <Alert variant="error">
          <AlertCircle />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {/* Requirement Information */}
      <Card>
        <CardHeader>
          <CardTitle>Requirement details</CardTitle>
          <CardDescription>
            Specify what material you need and its intended application so waste
            producers can evaluate real industrial demand.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="br-title">Requirement title *</Label>
              <Input
                id="br-title"
                value={values.title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder="e.g., Dry Wood Fiber for Acoustic Panel Pressing"
                aria-invalid={Boolean(errors.title)}
              />
              <FieldError message={errors.title} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="br-material">Desired material or resource *</Label>
              <Input
                id="br-material"
                value={values.requestedMaterial}
                onChange={(e) => setField("requestedMaterial", e.target.value)}
                placeholder="e.g., Untreated Hardwood Sawdust"
                aria-invalid={Boolean(errors.requestedMaterial)}
              />
              <FieldError message={errors.requestedMaterial} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="br-category">
                Material category{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Select
                id="br-category"
                value={values.materialCategory ?? ""}
                onChange={(e) => setField("materialCategory", e.target.value)}
              >
                <option value="">Any / not specified</option>
                {MATERIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="br-application">Intended application *</Label>
              <Input
                id="br-application"
                value={values.intendedApplication}
                onChange={(e) =>
                  setField("intendedApplication", e.target.value)
                }
                placeholder="e.g., Seeking wood-derived material for manufacturing compressed acoustic panels."
                aria-invalid={Boolean(errors.intendedApplication)}
              />
              <FieldError message={errors.intendedApplication} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="br-description">Detailed description *</Label>
              <Textarea
                id="br-description"
                rows={4}
                value={values.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Describe acceptable condition, moisture/contamination limits, packaging preferences, and delivery context."
                aria-invalid={Boolean(errors.description)}
              />
              <FieldError message={errors.description} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="br-alternatives">
                Acceptable alternatives{" "}
                <span className="font-normal text-muted-foreground">
                  (optional, comma or newline separated)
                </span>
              </Label>
              <Textarea
                id="br-alternatives"
                rows={2}
                value={values.acceptableAlternativesText ?? ""}
                onChange={(e) =>
                  setField("acceptableAlternativesText", e.target.value)
                }
                placeholder="e.g., Rice husk, softwood shavings"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quantity & Budget */}
      <Card>
        <CardHeader>
          <CardTitle>Quantity &amp; public budget guidance</CardTitle>
          <CardDescription>
            Target price and total budget are optional fields shown on published
            demand to help suppliers assess fit. Private conventional baseline
            benchmarks are kept separate from marketplace listings.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="br-qty">Required quantity *</Label>
              <Input
                id="br-qty"
                type="text"
                inputMode="decimal"
                value={values.requiredQuantity}
                onChange={(e) => setField("requiredQuantity", e.target.value)}
                placeholder="e.g., 500"
                className="tabular-nums"
                aria-invalid={Boolean(errors.requiredQuantity)}
              />
              <FieldError message={errors.requiredQuantity} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="br-unit">Measurement unit *</Label>
              <MeasurementUnitSelect
                id="br-unit"
                value={values.unit}
                onChange={(val) => setField("unit", val as MeasurementUnit)}
              />
              <FieldError message={errors.unit} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="br-target-price">
                Target price per {values.unit}{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="br-target-price"
                type="text"
                inputMode="decimal"
                value={values.targetPricePerUnit ?? ""}
                onChange={(e) => setField("targetPricePerUnit", e.target.value)}
                placeholder="e.g., 0.25"
                className="tabular-nums"
                aria-invalid={Boolean(errors.targetPricePerUnit)}
              />
              <FieldError message={errors.targetPricePerUnit} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="br-max-budget">
                Maximum total budget{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="br-max-budget"
                type="text"
                inputMode="decimal"
                value={values.maxTotalBudget ?? ""}
                onChange={(e) => setField("maxTotalBudget", e.target.value)}
                placeholder="e.g., 2500"
                className="tabular-nums"
                aria-invalid={Boolean(errors.maxTotalBudget)}
              />
              <FieldError message={errors.maxTotalBudget} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="br-currency">Currency *</Label>
              <Select
                id="br-currency"
                value={values.currency}
                onChange={(e) => setField("currency", e.target.value)}
              >
                {CURRENCY_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="br-distance">
                Max sourcing distance (km){" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="br-distance"
                type="text"
                inputMode="decimal"
                value={values.maxDistanceKm ?? ""}
                onChange={(e) => setField("maxDistanceKm", e.target.value)}
                placeholder="e.g., 250"
                className="tabular-nums"
                aria-invalid={Boolean(errors.maxDistanceKm)}
              />
              <FieldError message={errors.maxDistanceKm} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Location */}
      <Card>
        <CardHeader>
          <CardTitle>Public delivery region</CardTitle>
          <CardDescription>
            Share general region information only—do not enter private street
            addresses.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="br-city">City</Label>
            <Input
              id="br-city"
              value={values.city ?? ""}
              onChange={(e) => setField("city", e.target.value)}
              placeholder="e.g., Eugene"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="br-state">State / Region</Label>
            <Input
              id="br-state"
              value={values.stateRegion ?? ""}
              onChange={(e) => setField("stateRegion", e.target.value)}
              placeholder="e.g., Oregon"
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="br-country">Country *</Label>
            <Input
              id="br-country"
              value={values.country}
              onChange={(e) => setField("country", e.target.value)}
              placeholder="e.g., USA"
              aria-invalid={Boolean(errors.country)}
            />
            <FieldError message={errors.country} />
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-5 py-4">
        <Button
          type="button"
          variant="ghost"
          disabled={isPending}
          nativeButton={false}
          render={<Link href="/requirements" />}
        >
          Cancel
        </Button>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode === "edit" && values.status === "paused" ? (
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={() => void submitWithStatus("paused")}
            >
              Save as paused
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => void submitWithStatus("draft")}
          >
            {isPending ? <Loader2 className="animate-spin" /> : null}
            Save draft
          </Button>
          <Button
            type="button"
            disabled={isPending}
            onClick={() => void submitWithStatus("active")}
          >
            {isPending ? (
              <>
                <Loader2 className="animate-spin" />
                Saving...
              </>
            ) : mode === "create" ? (
              "Publish requirement"
            ) : (
              "Save & publish"
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
