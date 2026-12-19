"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Check,
  Factory,
  PackageSearch,
  Lock,
  Globe2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/shared/form-error";
import {
  BUSINESS_TYPE_OPTIONS,
  INDUSTRY_OPTIONS,
  formatCapabilityLabel,
  onboardingStep1Schema,
  onboardingStep2Schema,
  onboardingStep3Schema,
  onboardingStep4Schema,
  parseListInput,
  slugifyBusinessName,
  type BusinessCapabilityChoice,
  type BusinessOnboardingInput,
} from "@/lib/validation/business";
import { completeOnboardingAction } from "./actions";

const STEPS = [
  { id: 1, label: "Role" },
  { id: 2, label: "Business" },
  { id: 3, label: "Operations" },
  { id: 4, label: "Review" },
] as const;

const ROLE_CARDS: {
  value: BusinessCapabilityChoice;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    value: "producer",
    title: "Waste Producer",
    description:
      "Businesses that generate industrial waste, manufacturing by-products, surplus materials or reusable resources.",
    icon: Factory,
  },
  {
    value: "buyer",
    title: "Resource Buyer",
    description:
      "Businesses seeking alternative raw materials, reusable resources or cost-effective industrial inputs.",
    icon: PackageSearch,
  },
  {
    value: "both",
    title: "Both Producer & Buyer",
    description:
      "Businesses that generate waste streams and also procure reusable or alternative materials.",
    icon: ArrowLeftRight,
  },
];

export function OnboardingWizard({ userEmail }: { userEmail: string }) {
  const router = useRouter();
  const submittedRef = React.useRef(false);
  const [step, setStep] = React.useState(1);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [partialBusinessId, setPartialBusinessId] = React.useState<string | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const [values, setValues] = React.useState<BusinessOnboardingInput>({
    roleChoice: "producer",
    name: "",
    industry: "",
    customIndustry: "",
    businessType: "Manufacturer",
    description: "",
    city: "",
    stateRegion: "",
    country: "",
    postalCode: "",
    websiteUrl: "",
    rawMaterialsText: "",
    operationalProcessesText: "",
    operationalNotes: "",
    contactEmail: userEmail,
    contactPhone: "",
    streetAddress: "",
    publishProfile: true,
    confirmPublicListing: false,
  });

  function updateField<K extends keyof BusinessOnboardingInput>(
    key: K,
    val: BusinessOnboardingInput[K]
  ) {
    setValues((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  function mapZodIssues(issues: { path: PropertyKey[]; message: string }[]) {
    const next: Record<string, string> = {};
    for (const issue of issues) {
      const key = String(issue.path[0] ?? "form");
      if (!next[key]) next[key] = issue.message;
    }
    return next;
  }

  function validateCurrentStep(targetStep: number): boolean {
    setFormError(null);
    if (targetStep === 1) {
      const res = onboardingStep1Schema.safeParse({
        roleChoice: values.roleChoice,
      });
      if (!res.success) {
        setErrors(mapZodIssues(res.error.issues));
        return false;
      }
    } else if (targetStep === 2) {
      const res = onboardingStep2Schema.safeParse(values);
      if (!res.success) {
        setErrors(mapZodIssues(res.error.issues));
        return false;
      }
      if (
        values.industry === "Other" &&
        (!values.customIndustry || values.customIndustry.trim().length < 2)
      ) {
        setErrors({
          customIndustry: "Describe your industry when selecting Other.",
        });
        return false;
      }
    } else if (targetStep === 3) {
      const res = onboardingStep3Schema.safeParse(values);
      if (!res.success) {
        setErrors(mapZodIssues(res.error.issues));
        return false;
      }
    } else if (targetStep === 4) {
      const res = onboardingStep4Schema.safeParse(values);
      if (!res.success) {
        setErrors(mapZodIssues(res.error.issues));
        return false;
      }
    }
    setErrors({});
    return true;
  }

  function handleNext() {
    if (!validateCurrentStep(step)) return;
    setStep((prev) => Math.min(4, prev + 1));
  }

  function handleBack() {
    setErrors({});
    setFormError(null);
    setStep((prev) => Math.max(1, prev - 1));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateCurrentStep(4) || submittedRef.current || isSubmitting) return;

    submittedRef.current = true;
    setIsSubmitting(true);
    setFormError(null);

    try {
      const res = await completeOnboardingAction(values);

      if (res.status === "success") {
        router.replace(res.redirectTo);
        router.refresh();
        return;
      }

      if (res.redirectTo) {
        router.replace(res.redirectTo);
        return;
      }

      setFormError(res.message);
      if (res.fieldErrors) setErrors(res.fieldErrors);
      if (res.partialBusinessId) setPartialBusinessId(res.partialBusinessId);
      submittedRef.current = false;
      setIsSubmitting(false);
    } catch {
      setFormError(
        "A network error occurred while saving. Your progress is preserved — please try again."
      );
      submittedRef.current = false;
      setIsSubmitting(false);
    }
  }

  const resolvedIndustry =
    values.industry === "Other"
      ? values.customIndustry?.trim() || "Other"
      : values.industry || "—";

  const isProducerSelected =
    values.roleChoice === "producer" || values.roleChoice === "both";
  const isBuyerSelected =
    values.roleChoice === "buyer" || values.roleChoice === "both";

  const progressPercent = (step / STEPS.length) * 100;

  return (
    <div className="mx-auto w-full max-w-3xl">
      {/* Step indicator & progress bar */}
      <div className="mb-8 space-y-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-forest">
            Step {step} of {STEPS.length} — {STEPS[step - 1].label}
          </span>
          <span className="tabular-nums text-muted-foreground">
            {Math.round(progressPercent)}% complete
          </span>
        </div>
        <Progress
          value={progressPercent}
          label="Business onboarding progress"
        />
        <ol className="grid grid-cols-4 gap-2 pt-1">
          {STEPS.map((s) => {
            const done = step > s.id;
            const current = step === s.id;
            return (
              <li
                key={s.id}
                className={cn(
                  "flex items-center gap-2 text-xs font-medium",
                  current
                    ? "text-forest"
                    : done
                      ? "text-primary"
                      : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-md border text-[0.7rem] tabular-nums",
                    current && "border-primary bg-primary text-primary-foreground",
                    done && "border-primary/30 bg-surface-soft text-primary",
                    !current && !done && "border-border bg-surface text-muted-foreground"
                  )}
                >
                  {done ? <Check className="size-3.5" /> : s.id}
                </span>
                <span className="hidden truncate sm:inline">{s.label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-border bg-surface shadow-xs"
      >
        <div className="p-6 sm:p-8">
          {formError ? (
            <Alert variant="error" className="mb-6">
              <AlertCircle />
              <div className="flex-1">
                <AlertDescription>{formError}</AlertDescription>
                {partialBusinessId ? (
                  <Link
                    href="/settings/business"
                    className="mt-2 inline-block text-xs font-semibold text-error underline underline-offset-4"
                  >
                    Open Business Settings to finish setup
                  </Link>
                ) : null}
              </div>
            </Alert>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {/* STEP 1: Role Selection */}
              {step === 1 ? (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-heading text-xl font-bold text-forest">
                      How will your business use Resyqle?
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-secondary">
                      Select your primary operational role. You can update this
                      later in Business Settings without creating another
                      account.
                    </p>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Business capability role"
                    className="grid gap-3.5"
                  >
                    {ROLE_CARDS.map((card) => {
                      const Icon = card.icon;
                      const selected = values.roleChoice === card.value;
                      return (
                        <button
                          key={card.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => updateField("roleChoice", card.value)}
                          className={cn(
                            "flex w-full items-start gap-4 rounded-xl border p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                            selected
                              ? "border-primary bg-surface-soft"
                              : "border-border bg-surface hover:border-border-strong hover:bg-surface-secondary/50"
                          )}
                        >
                          <span
                            className={cn(
                              "flex size-10 shrink-0 items-center justify-center rounded-lg border",
                              selected
                                ? "border-primary/25 bg-primary text-primary-foreground"
                                : "border-border bg-surface-secondary text-ink-secondary"
                            )}
                          >
                            <Icon className="size-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-heading text-sm font-semibold text-forest">
                                {card.title}
                              </span>
                              <span
                                className={cn(
                                  "flex size-5 shrink-0 items-center justify-center rounded-full border",
                                  selected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border-strong bg-surface"
                                )}
                              >
                                {selected ? <Check className="size-3" /> : null}
                              </span>
                            </span>
                            <span className="mt-1 block text-sm leading-relaxed text-ink-secondary">
                              {card.description}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <FieldError message={errors.roleChoice} />
                </div>
              ) : null}

              {/* STEP 2: Business Information */}
              {step === 2 ? (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-heading text-xl font-bold text-forest">
                      Business profile details
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-secondary">
                      Basic identity and location fields used on the platform.
                      Your website URL is stored privately with business contact
                      details.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="ob-name">Business name *</Label>
                      <Input
                        id="ob-name"
                        value={values.name}
                        onChange={(e) => updateField("name", e.target.value)}
                        placeholder="e.g., Northwood Joinery Works"
                        aria-invalid={Boolean(errors.name)}
                      />
                      {values.name.trim().length >= 2 ? (
                        <p className="text-xs text-muted-foreground">
                          Identifier slug:{" "}
                          <code className="rounded bg-surface-secondary px-1.5 py-0.5 font-mono text-[0.7rem] text-forest">
                            {slugifyBusinessName(values.name)}
                          </code>
                        </p>
                      ) : null}
                      <FieldError message={errors.name} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-industry">Industry *</Label>
                      <Select
                        id="ob-industry"
                        value={values.industry}
                        onChange={(e) => updateField("industry", e.target.value)}
                        aria-invalid={Boolean(errors.industry)}
                      >
                        <option value="">Select industry...</option>
                        {INDUSTRY_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </Select>
                      <FieldError message={errors.industry} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-type">Business type *</Label>
                      <Select
                        id="ob-type"
                        value={values.businessType}
                        onChange={(e) =>
                          updateField("businessType", e.target.value)
                        }
                        aria-invalid={Boolean(errors.businessType)}
                      >
                        {BUSINESS_TYPE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </Select>
                      <FieldError message={errors.businessType} />
                    </div>

                    {values.industry === "Other" ? (
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="ob-custom-industry">
                          Specify industry *
                        </Label>
                        <Input
                          id="ob-custom-industry"
                          value={values.customIndustry ?? ""}
                          onChange={(e) =>
                            updateField("customIndustry", e.target.value)
                          }
                          placeholder="e.g., Ceramic Tile Manufacturing"
                          aria-invalid={Boolean(errors.customIndustry)}
                        />
                        <FieldError message={errors.customIndustry} />
                      </div>
                    ) : null}

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="ob-description">
                        Business description{" "}
                        <span className="text-muted-foreground font-normal">
                          (public)
                        </span>
                      </Label>
                      <Textarea
                        id="ob-description"
                        value={values.description ?? ""}
                        onChange={(e) =>
                          updateField("description", e.target.value)
                        }
                        placeholder="Summarize what your facility manufactures, processes, or procures."
                        rows={3}
                      />
                      <FieldError message={errors.description} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-city">City</Label>
                      <Input
                        id="ob-city"
                        value={values.city ?? ""}
                        onChange={(e) => updateField("city", e.target.value)}
                        placeholder="Pune"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-state">State / Region</Label>
                      <Input
                        id="ob-state"
                        value={values.stateRegion ?? ""}
                        onChange={(e) =>
                          updateField("stateRegion", e.target.value)
                        }
                        placeholder="Maharashtra"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-country">Country *</Label>
                      <Input
                        id="ob-country"
                        value={values.country}
                        onChange={(e) => updateField("country", e.target.value)}
                        placeholder="India"
                        aria-invalid={Boolean(errors.country)}
                      />
                      <FieldError message={errors.country} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-postal">Postal code</Label>
                      <Input
                        id="ob-postal"
                        value={values.postalCode ?? ""}
                        onChange={(e) =>
                          updateField("postalCode", e.target.value)
                        }
                        placeholder="Optional"
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="ob-website">
                        Website{" "}
                        <span className="text-muted-foreground font-normal">
                          (optional, stored privately)
                        </span>
                      </Label>
                      <Input
                        id="ob-website"
                        type="url"
                        value={values.websiteUrl ?? ""}
                        onChange={(e) =>
                          updateField("websiteUrl", e.target.value)
                        }
                        placeholder="https://company.example"
                        aria-invalid={Boolean(errors.websiteUrl)}
                      />
                      <FieldError message={errors.websiteUrl} />
                    </div>
                  </div>
                </div>
              ) : null}

              {/* STEP 3: Operational Information */}
              {step === 3 ? (
                <div className="space-y-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-heading text-xl font-bold text-forest">
                        Operational context
                      </h2>
                      <Badge variant="soft">
                        <Lock className="size-3" />
                        Private only
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-sm text-ink-secondary">
                      This information stays private to your business and will
                      later power AI-assisted discovery without publishing
                      internal process details. You can refine it anytime.
                    </p>
                  </div>

                  <div className="rounded-xl border border-border bg-surface-soft/70 p-4 text-xs leading-relaxed text-forest">
                    {isProducerSelected && isBuyerSelected ? (
                      <>
                        <strong>Producer &amp; Buyer guidance:</strong> Describe
                        the raw materials entering your plant, key processing
                        steps that produce by-products, and applications where
                        alternative or reused inputs could reduce procurement
                        cost.
                      </>
                    ) : isProducerSelected ? (
                      <>
                        <strong>Producer guidance:</strong> List input materials
                        and manufacturing steps (e.g., cutting, molding,
                        milling) to help identify overlooked industrial
                        by-products in future discovery phases.
                      </>
                    ) : (
                      <>
                        <strong>Buyer guidance:</strong> List materials you
                        currently procure, your production processes, and
                        intended applications to support alternative resource
                        discovery later.
                      </>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="ob-materials">
                        Raw materials used{" "}
                        <span className="font-normal text-muted-foreground">
                          (comma or newline separated)
                        </span>
                      </Label>
                      <Textarea
                        id="ob-materials"
                        rows={3}
                        value={values.rawMaterialsText ?? ""}
                        onChange={(e) =>
                          updateField("rawMaterialsText", e.target.value)
                        }
                        placeholder={
                          isProducerSelected
                            ? "e.g., Kiln-dried oak lumber, birch plywood, mild steel sheets"
                            : "e.g., Virgin HDPE pellets, corrugated kraft board, wood flour"
                        }
                      />
                      <FieldError message={errors.rawMaterialsText} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-processes">
                        Manufacturing or operational processes{" "}
                        <span className="font-normal text-muted-foreground">
                          (comma or newline separated)
                        </span>
                      </Label>
                      <Textarea
                        id="ob-processes"
                        rows={3}
                        value={values.operationalProcessesText ?? ""}
                        onChange={(e) =>
                          updateField("operationalProcessesText", e.target.value)
                        }
                        placeholder={
                          isProducerSelected
                            ? "e.g., CNC routing, laser cutting, sanding, injection molding"
                            : "e.g., Pellet extrusion, repulping, remelting, acoustic felt pressing"
                        }
                      />
                      <FieldError message={errors.operationalProcessesText} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-notes">
                        Business activities &amp; context{" "}
                        <span className="font-normal text-muted-foreground">
                          (optional)
                        </span>
                      </Label>
                      <Textarea
                        id="ob-notes"
                        rows={3}
                        value={values.operationalNotes ?? ""}
                        onChange={(e) =>
                          updateField("operationalNotes", e.target.value)
                        }
                        placeholder={
                          isBuyerSelected
                            ? "Describe intended material applications, general procurement priorities, or handling constraints."
                            : "Describe production routines or typical sources of industrial by-products."
                        }
                      />
                      <FieldError message={errors.operationalNotes} />
                    </div>
                  </div>
                </div>
              ) : null}

              {/* STEP 4: Contact & Review */}
              {step === 4 ? (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-heading text-xl font-bold text-forest">
                      Private contact &amp; review
                    </h2>
                    <p className="mt-1.5 text-sm text-ink-secondary">
                      Contact and street-address details are never exposed in
                      marketplace listings or public business directories.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="ob-contact-email">
                        Business contact email{" "}
                        <span className="font-normal text-muted-foreground">
                          (private)
                        </span>
                      </Label>
                      <Input
                        id="ob-contact-email"
                        type="email"
                        value={values.contactEmail ?? ""}
                        onChange={(e) =>
                          updateField("contactEmail", e.target.value)
                        }
                        placeholder="procurement@company.com"
                        aria-invalid={Boolean(errors.contactEmail)}
                      />
                      <FieldError message={errors.contactEmail} />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="ob-contact-phone">
                        Business phone{" "}
                        <span className="font-normal text-muted-foreground">
                          (private)
                        </span>
                      </Label>
                      <Input
                        id="ob-contact-phone"
                        type="tel"
                        value={values.contactPhone ?? ""}
                        onChange={(e) =>
                          updateField("contactPhone", e.target.value)
                        }
                        placeholder="Optional"
                      />
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="ob-address">
                        Street address{" "}
                        <span className="font-normal text-muted-foreground">
                          (private)
                        </span>
                      </Label>
                      <Input
                        id="ob-address"
                        value={values.streetAddress ?? ""}
                        onChange={(e) =>
                          updateField("streetAddress", e.target.value)
                        }
                        placeholder="Facility street address (optional)"
                      />
                    </div>
                  </div>

                  {/* Review Summary */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-background p-4 text-sm">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest">
                        <Globe2 className="size-3.5 text-primary" />
                        Public profile summary
                      </div>
                      <dl className="space-y-1.5 text-xs">
                        <div>
                          <dt className="text-muted-foreground">Business</dt>
                          <dd className="font-medium text-foreground">
                            {values.name || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Role</dt>
                          <dd className="font-medium text-foreground">
                            {formatCapabilityLabel(
                              isProducerSelected,
                              isBuyerSelected
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Industry</dt>
                          <dd className="font-medium text-foreground">
                            {resolvedIndustry} · {values.businessType}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Location</dt>
                          <dd className="font-medium text-foreground">
                            {[values.city, values.stateRegion, values.country]
                              .filter(Boolean)
                              .join(", ") || "—"}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="rounded-xl border border-border bg-surface-soft/60 p-4 text-sm">
                      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest">
                        <Lock className="size-3.5 text-primary" />
                        Private operational data
                      </div>
                      <dl className="space-y-1.5 text-xs">
                        <div>
                          <dt className="text-muted-foreground">
                            Raw materials
                          </dt>
                          <dd className="font-medium text-foreground">
                            {parseListInput(values.rawMaterialsText ?? "")
                              .length || "None added"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Processes</dt>
                          <dd className="font-medium text-foreground">
                            {parseListInput(
                              values.operationalProcessesText ?? ""
                            ).length || "None added"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">
                            Contact email
                          </dt>
                          <dd className="font-medium text-foreground break-all">
                            {values.contactEmail || "—"}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  {/* Publication options & explicit confirmation */}
                  <div className="space-y-3 rounded-xl border border-border bg-surface-secondary/60 p-4">
                    <label className="flex cursor-pointer items-start gap-3 text-sm">
                      <Checkbox
                        checked={values.publishProfile}
                        onChange={(e) =>
                          updateField("publishProfile", e.target.checked)
                        }
                        className="mt-0.5"
                      />
                      <span>
                        <span className="font-medium text-foreground">
                          Publish business profile for future marketplace
                          visibility
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          Only business name, role, industry, description, and
                          general city/region/country are public. Contact and
                          operational fields remain private.
                        </span>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 border-t border-border pt-3 text-sm">
                      <Checkbox
                        checked={values.confirmPublicListing}
                        onChange={(e) =>
                          updateField("confirmPublicListing", e.target.checked)
                        }
                        className="mt-0.5"
                      />
                      <span>
                        <span className="font-medium text-foreground">
                          I confirm these details are accurate and understand
                          the public/private visibility separation. *
                        </span>
                      </span>
                    </label>
                    <FieldError message={errors.confirmPublicListing} />
                  </div>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Wizard footer controls */}
        <div className="flex items-center justify-between gap-3 border-t border-border bg-surface-secondary/40 px-6 py-4 rounded-b-2xl sm:px-8">
          <Button
            type="button"
            variant="ghost"
            onClick={handleBack}
            disabled={step === 1 || isSubmitting}
          >
            <ArrowLeft />
            Back
          </Button>

          {step < 4 ? (
            <Button type="button" onClick={handleNext}>
              Continue
              <ArrowRight />
            </Button>
          ) : (
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Creating business...
                </>
              ) : (
                <>
                  Complete setup
                  <Check />
                </>
              )}
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
