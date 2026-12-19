"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Info, Loader2, Lock } from "lucide-react";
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
  GENERATION_FREQUENCIES,
  GENERATION_FREQUENCY_LABELS,
  LISTING_DESCRIPTION_EXAMPLE,
  LISTING_DESCRIPTION_PLACEHOLDER,
  MATERIAL_CATEGORIES,
  wasteListingFormSchema,
  type GenerationFrequency,
  type WasteListingFormInput,
} from "@/lib/validation/marketplace";
import { createListingAction, updateListingAction } from "./actions";

export function ListingForm({
  mode,
  listingId,
  initialValues,
  reservedQuantity = 0,
  businessPublished = true,
}: {
  mode: "create" | "edit";
  listingId?: string;
  initialValues: WasteListingFormInput;
  reservedQuantity?: number;
  businessPublished?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const submittedRef = React.useRef(false);

  const [values, setValues] = React.useState<WasteListingFormInput>(initialValues);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isPending, setIsPending] = React.useState(false);

  const unitLocked = mode === "edit" && reservedQuantity > 0;

  function setField<K extends keyof WasteListingFormInput>(
    key: K,
    val: WasteListingFormInput[K]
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
    const candidate: WasteListingFormInput = { ...values, status: targetStatus };

    const parsed = wasteListingFormSchema.safeParse(candidate);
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
          ? await createListingAction(candidate)
          : await updateListingAction(listingId!, candidate);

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
            Your business profile is currently unpublished. You can still save
            and manage listings, but other businesses will not see them in the
            marketplace until you publish your profile in{" "}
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

      {/* Material Information */}
      <Card>
        <CardHeader>
          <CardTitle>Material information</CardTitle>
          <CardDescription>
            Describe your waste material accurately in plain text so buyers can
            evaluate suitability. No structured material passport is required.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="wl-title">Listing title *</Label>
              <Input
                id="wl-title"
                value={values.title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder="e.g., Untreated Kiln-Dried Pine Sawdust — Bulk Bags"
                aria-invalid={Boolean(errors.title)}
              />
              <FieldError message={errors.title} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wl-material-name">Material name *</Label>
              <Input
                id="wl-material-name"
                value={values.materialName}
                onChange={(e) => setField("materialName", e.target.value)}
                placeholder="e.g., Pine Wood Sawdust"
                aria-invalid={Boolean(errors.materialName)}
              />
              <FieldError message={errors.materialName} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wl-category">Material category *</Label>
              <Select
                id="wl-category"
                value={values.materialCategory}
                onChange={(e) => setField("materialCategory", e.target.value)}
                aria-invalid={Boolean(errors.materialCategory)}
              >
                <option value="">Select category...</option>
                {MATERIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.materialCategory} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="wl-description">
                Free-text material description *
              </Label>
              <Textarea
                id="wl-description"
                rows={5}
                value={values.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder={LISTING_DESCRIPTION_PLACEHOLDER}
                aria-invalid={Boolean(errors.description)}
              />
              <p className="text-xs leading-relaxed text-muted-foreground">
                <strong>Suggested example:</strong> {LISTING_DESCRIPTION_EXAMPLE}
              </p>
              <FieldError message={errors.description} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quantity & Shared Unit */}
      <Card>
        <CardHeader>
          <CardTitle>Quantities &amp; shared measurement unit</CardTitle>
          <CardDescription>
            Every quantity field in this listing uses the same measurement unit.
            Estimated future generation is informational only and is never
            counted as available stock.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {reservedQuantity > 0 ? (
            <Alert variant="info">
              <Lock />
              <AlertDescription>
                <span className="tabular-nums font-medium">
                  {reservedQuantity} {values.unit}
                </span>{" "}
                is currently reserved for active exchange requests. Measurement
                unit is locked and available stock cannot be lowered below{" "}
                {reservedQuantity} {values.unit}.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="wl-unit">Shared measurement unit *</Label>
              <MeasurementUnitSelect
                id="wl-unit"
                value={values.unit}
                disabled={unitLocked}
                onChange={(val) => setField("unit", val as MeasurementUnit)}
              />
              <FieldError message={errors.unit} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wl-available">
                Available stock ({values.unit}) *
              </Label>
              <Input
                id="wl-available"
                type="text"
                inputMode="decimal"
                value={values.availableQuantity}
                onChange={(e) => setField("availableQuantity", e.target.value)}
                placeholder="e.g., 1000"
                className="tabular-nums"
                aria-invalid={Boolean(errors.availableQuantity)}
              />
              <FieldError message={errors.availableQuantity} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wl-moq">
                Minimum order quantity ({values.unit}) *
              </Label>
              <Input
                id="wl-moq"
                type="text"
                inputMode="decimal"
                value={values.minimumOrderQuantity}
                onChange={(e) =>
                  setField("minimumOrderQuantity", e.target.value)
                }
                placeholder="e.g., 100"
                className="tabular-nums"
                aria-invalid={Boolean(errors.minimumOrderQuantity)}
              />
              <FieldError message={errors.minimumOrderQuantity} />
            </div>
          </div>

          <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wl-est-gen">
                Estimated future generation ({values.unit}){" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </Label>
              <Input
                id="wl-est-gen"
                type="text"
                inputMode="decimal"
                value={values.estimatedGenerationQuantity ?? ""}
                onChange={(e) =>
                  setField("estimatedGenerationQuantity", e.target.value)
                }
                placeholder="Informational only"
                className="tabular-nums"
                aria-invalid={Boolean(errors.estimatedGenerationQuantity)}
              />
              <FieldError message={errors.estimatedGenerationQuantity} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wl-frequency">Generation frequency</Label>
              <Select
                id="wl-frequency"
                value={values.generationFrequency ?? ""}
                onChange={(e) =>
                  setField(
                    "generationFrequency",
                    e.target.value as GenerationFrequency | ""
                  )
                }
                aria-invalid={Boolean(errors.generationFrequency)}
              >
                <option value="">Not specified</option>
                {GENERATION_FREQUENCIES.map((freq) => (
                  <option key={freq} value={freq}>
                    {GENERATION_FREQUENCY_LABELS[freq]}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.generationFrequency} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pricing & Location */}
      <Card>
        <CardHeader>
          <CardTitle>Pricing &amp; public location</CardTitle>
          <CardDescription>
            Prices are per {values.unit}. Enter 0 if material is offered free
            for pickup. Do not include private street addresses here.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="wl-price">
                Price per {values.unit} *
              </Label>
              <Input
                id="wl-price"
                type="text"
                inputMode="decimal"
                value={values.pricePerUnit}
                onChange={(e) => setField("pricePerUnit", e.target.value)}
                placeholder="e.g., 0.25"
                className="tabular-nums"
                aria-invalid={Boolean(errors.pricePerUnit)}
              />
              <FieldError message={errors.pricePerUnit} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wl-currency">Currency *</Label>
              <Select
                id="wl-currency"
                value={values.currency}
                onChange={(e) => setField("currency", e.target.value)}
                aria-invalid={Boolean(errors.currency)}
              >
                {CURRENCY_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
              <FieldError message={errors.currency} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wl-city">City</Label>
              <Input
                id="wl-city"
                value={values.city ?? ""}
                onChange={(e) => setField("city", e.target.value)}
                placeholder="e.g., Pune"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wl-state">State / Region</Label>
              <Input
                id="wl-state"
                value={values.stateRegion ?? ""}
                onChange={(e) => setField("stateRegion", e.target.value)}
                placeholder="e.g., Maharashtra"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="wl-country">Country *</Label>
              <Input
                id="wl-country"
                value={values.country}
                onChange={(e) => setField("country", e.target.value)}
                placeholder="e.g., India"
                aria-invalid={Boolean(errors.country)}
              />
              <FieldError message={errors.country} />
            </div>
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
          render={<Link href="/listings" />}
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
              "Publish listing"
            ) : (
              "Save & publish"
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
