"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  HelpCircle,
  Info,
  Loader2,
  Package,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { MeasurementUnitSelect } from "@/features/marketplace/status-badge";
import {
  CURRENCY_OPTIONS,
  formatMoney,
  formatQuantity,
} from "@/lib/validation/marketplace";
import {
  findLiveBuyersForWasteAction,
  runResourceDiscoveryAction,
  runWasteDiscoveryAction,
  updateRecommendationStatusAction,
  type LiveListingOpportunity,
  type LiveRequirementOpportunity,
  type PersistedResourceRecommendation,
  type PersistedWasteRecommendation,
} from "./actions";

interface RequirementSummary {
  id: string;
  title: string;
  requested_material: string;
  intended_application: string;
  description: string;
  required_quantity: number;
  unit: string;
  target_price_per_unit: number | null;
  currency: string;
}

interface DiscoveryClientProps {
  isProducer: boolean;
  isBuyer: boolean;
  initialMode: "waste" | "resources";
  businessContext: {
    industry: string;
    businessType: string;
    description: string;
    rawMaterialsText: string;
    processesText: string;
  };
  hasOperationalContext: boolean;
  buyerRequirements: RequirementSummary[];
  initialWasteHistory: PersistedWasteRecommendation[];
  initialResourceHistory: PersistedResourceRecommendation[];
}

export function DiscoveryClient({
  isProducer,
  isBuyer,
  initialMode,
  businessContext,
  hasOperationalContext,
  buyerRequirements,
  initialWasteHistory,
  initialResourceHistory,
}: DiscoveryClientProps) {
  const [mode, setMode] = React.useState<"waste" | "resources">(initialMode);

  // Producer Waste Discovery state
  const [wIndustry, setWIndustry] = React.useState(businessContext.industry);
  const [wType, setWType] = React.useState(businessContext.businessType);
  const [wActivity, setWActivity] = React.useState(businessContext.description);
  const [wMaterials, setWMaterials] = React.useState(
    businessContext.rawMaterialsText
  );
  const [wProcesses, setWProcesses] = React.useState(
    businessContext.processesText
  );
  const [wExtra, setWExtra] = React.useState("");
  const [wNotice, setWNotice] = React.useState(false);
  const [wLoading, setWLoading] = React.useState(false);
  const [wError, setWError] = React.useState<string | null>(null);
  const [wDisclaimer, setWDisclaimer] = React.useState<string | null>(null);
  const [wModelUsed, setWModelUsed] = React.useState<string | null>(null);
  const [wasteItems, setWasteItems] =
    React.useState<PersistedWasteRecommendation[]>(initialWasteHistory);
  const [wLiveReqs, setWLiveReqs] = React.useState<LiveRequirementOpportunity[]>(
    []
  );
  const [unsureOpen, setUnsureOpen] = React.useState<Record<string, boolean>>(
    {}
  );
  const [actionBusyId, setActionBusyId] = React.useState<string | null>(null);

  // Buyer Resource Discovery state
  const [rReqId, setRReqId] = React.useState("");
  const [rIndustry, setRIndustry] = React.useState(businessContext.industry);
  const [rActivity, setRActivity] = React.useState(businessContext.description);
  const [rProcesses, setRProcesses] = React.useState(
    businessContext.processesText
  );
  const [rApplication, setRApplication] = React.useState("");
  const [rFunctional, setRFunctional] = React.useState("");
  const [rCurrentMaterial, setRCurrentMaterial] = React.useState("");
  const [rQty, setRQty] = React.useState("");
  const [rUnit, setRUnit] = React.useState("kg");
  const [rPrice, setRPrice] = React.useState("");
  const [rCurrency, setRCurrency] = React.useState("USD");
  const [rNotice, setRNotice] = React.useState(false);
  const [rLoading, setRLoading] = React.useState(false);
  const [rError, setRError] = React.useState<string | null>(null);
  const [rDisclaimer, setRDisclaimer] = React.useState<string | null>(null);
  const [rModelUsed, setRModelUsed] = React.useState<string | null>(null);
  const [resourceItems, setResourceItems] =
    React.useState<PersistedResourceRecommendation[]>(initialResourceHistory);
  const [rLiveListings, setRLiveListings] = React.useState<
    LiveListingOpportunity[]
  >([]);

  function handleSelectRequirement(id: string) {
    setRReqId(id);
    const req = buyerRequirements.find((r) => r.id === id);
    if (!req) return;
    setRCurrentMaterial(req.requested_material);
    setRApplication(req.intended_application);
    setRFunctional(req.description);
    setRQty(String(req.required_quantity));
    setRUnit(req.unit);
    setRPrice(
      req.target_price_per_unit !== null ? String(req.target_price_per_unit) : ""
    );
    setRCurrency(req.currency);
  }

  async function handleRunWaste(e: React.FormEvent) {
    e.preventDefault();
    if (wLoading) return;
    setWError(null);
    setWLoading(true);
    try {
      const res = await runWasteDiscoveryAction({
        industry: wIndustry,
        businessType: wType,
        businessActivity: wActivity,
        rawMaterials: wMaterials,
        processes: wProcesses,
        additionalContext: wExtra,
        aiNoticeAccepted: wNotice as true,
      });
      if (res.status === "error") {
        setWError(res.message);
      } else {
        setWasteItems((prev) => [...res.recommendations, ...prev]);
        setWLiveReqs(res.liveRequirements);
        setWDisclaimer(res.disclaimer);
        setWModelUsed(res.modelUsed);
      }
    } finally {
      setWLoading(false);
    }
  }

  async function handleRunResources(e: React.FormEvent) {
    e.preventDefault();
    if (rLoading) return;
    setRError(null);
    setRLoading(true);
    try {
      const res = await runResourceDiscoveryAction({
        sourceRequirementId: rReqId || "",
        industry: rIndustry,
        businessActivity: rActivity,
        processes: rProcesses,
        intendedApplication: rApplication,
        functionalRequirements: rFunctional,
        currentMaterial: rCurrentMaterial,
        requiredQuantity: rQty,
        unit: (rQty ? rUnit : "") as "" | "g" | "kg" | "t" | "ml" | "l" | "m3" | "unit",
        targetPricePerUnit: rPrice,
        currency: rPrice ? rCurrency : "",
        aiNoticeAccepted: rNotice as true,
      });
      if (res.status === "error") {
        setRError(res.message);
      } else {
        setResourceItems((prev) => [...res.recommendations, ...prev]);
        setRLiveListings(res.liveListings);
        setRDisclaimer(res.disclaimer);
        setRModelUsed(res.modelUsed);
      }
    } finally {
      setRLoading(false);
    }
  }

  async function handleWasteDecision(
    rec: PersistedWasteRecommendation,
    decision: "confirmed" | "dismissed"
  ) {
    setActionBusyId(rec.id);
    try {
      const res = await updateRecommendationStatusAction(rec.id, decision);
      if (res.status === "success") {
        if (decision === "dismissed") {
          setWasteItems((prev) => prev.filter((item) => item.id !== rec.id));
        } else {
          setWasteItems((prev) =>
            prev.map((item) =>
              item.id === rec.id ? { ...item, status: "confirmed" } : item
            )
          );
          const buyers = await findLiveBuyersForWasteAction(
            rec.suggestion.materialName,
            rec.suggestion.suggestedCategory
          );
          if (buyers.status === "success" && buyers.items.length > 0) {
            setWLiveReqs((prev) => {
              const seen = new Set(prev.map((r) => r.id));
              return [
                ...prev,
                ...buyers.items.filter((r) => !seen.has(r.id)),
              ].slice(0, 12);
            });
          }
        }
      }
    } finally {
      setActionBusyId(null);
    }
  }

  async function handleDismissResource(id: string) {
    setActionBusyId(id);
    try {
      const res = await updateRecommendationStatusAction(id, "dismissed");
      if (res.status === "success") {
        setResourceItems((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setActionBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {isProducer && isBuyer ? (
        <div
          role="tablist"
          aria-label="Discovery mode"
          className="inline-flex rounded-xl border border-border bg-surface p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "waste"}
            onClick={() => setMode("waste")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === "waste"
                ? "bg-forest text-on-dark"
                : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
            )}
          >
            <Package className="size-4" />
            Discover Waste
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "resources"}
            onClick={() => setMode("resources")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === "resources"
                ? "bg-forest text-on-dark"
                : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
            )}
          >
            <ClipboardList className="size-4" />
            Discover Resources
          </button>
        </div>
      ) : null}

      {mode === "waste" && isProducer ? (
        <div className="space-y-6">
          {!hasOperationalContext ? (
            <Alert variant="warning">
              <Info />
              <AlertDescription>
                Your Business Profile is missing raw materials or processes. Add
                them in{" "}
                <Link
                  href="/settings/business"
                  className="font-semibold underline underline-offset-4"
                >
                  Business Settings
                </Link>{" "}
                to prefill future analyses automatically, or enter them below.
              </AlertDescription>
            </Alert>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Operational context for waste discovery</CardTitle>
              <CardDescription>
                Review and edit the information before running AI analysis. Only
                the text below is sent — never private contacts or addresses.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRunWaste} className="space-y-4">
                {wError ? (
                  <Alert variant="error">
                    <AlertCircle />
                    <AlertDescription>{wError}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="wd-industry">Industry</Label>
                    <Input
                      id="wd-industry"
                      value={wIndustry}
                      onChange={(e) => setWIndustry(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="wd-type">Business type</Label>
                    <Input
                      id="wd-type"
                      value={wType}
                      onChange={(e) => setWType(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wd-activity">Business activity</Label>
                  <Textarea
                    id="wd-activity"
                    rows={2}
                    value={wActivity}
                    onChange={(e) => setWActivity(e.target.value)}
                    placeholder="Describe what your facility manufactures or processes..."
                    required
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="wd-materials">Raw materials used</Label>
                    <Textarea
                      id="wd-materials"
                      rows={3}
                      value={wMaterials}
                      onChange={(e) => setWMaterials(e.target.value)}
                      placeholder="e.g., Untreated pine lumber, mild steel sheet, kraft paperboard..."
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="wd-processes">
                      Manufacturing / operational processes
                    </Label>
                    <Textarea
                      id="wd-processes"
                      rows={3}
                      value={wProcesses}
                      onChange={(e) => setWProcesses(e.target.value)}
                      placeholder="e.g., Cutting, sanding, CNC milling, stamping, packaging..."
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wd-extra">
                    Additional context (optional)
                  </Label>
                  <Textarea
                    id="wd-extra"
                    rows={2}
                    value={wExtra}
                    onChange={(e) => setWExtra(e.target.value)}
                    placeholder="Mention coatings, glues, solvents, moisture, or sorting practices..."
                  />
                </div>

                <div className="rounded-lg border border-border bg-background p-3.5">
                  <label className="flex items-start gap-2.5 text-xs text-ink-secondary cursor-pointer">
                    <Checkbox
                      checked={wNotice}
                      onChange={(e) => setWNotice(e.target.checked)}
                    />
                    <span>
                      I understand that the selected operational text is sent to
                      an external AI provider (Google Gemini) for advisory
                      analysis. I have avoided including confidential, personal,
                      or proprietary pricing data.
                    </span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    Suggestions are hypothetical until you confirm generation
                    and publish a listing yourself.
                  </p>
                  <Button type="submit" disabled={wLoading || !wNotice}>
                    {wLoading ? (
                      <>
                        <Loader2 className="animate-spin" />
                        Analyzing operations...
                      </>
                    ) : (
                      <>
                        <Sparkles />
                        Generate waste suggestions
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {wLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-64 rounded-xl" />
              <Skeleton className="h-64 rounded-xl" />
            </div>
          ) : null}

          {wDisclaimer ? (
            <Alert variant="info">
              <Info />
              <AlertDescription>
                <strong>Advisory AI output ({wModelUsed}):</strong>{" "}
                {wDisclaimer}
              </AlertDescription>
            </Alert>
          ) : null}

          {wasteItems.length > 0 ? (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-semibold text-forest">
                Hypothetical waste-stream suggestions
              </h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {wasteItems.map((rec) => {
                  const s = rec.suggestion;
                  const confirmed =
                    rec.status === "confirmed" || rec.status === "converted";
                  return (
                    <Card
                      key={rec.id}
                      className={cn(
                        "flex flex-col justify-between p-5",
                        confirmed && "border-primary/40 bg-surface-soft/20"
                      )}
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="font-heading text-base font-semibold text-forest">
                              {s.materialName}
                            </h3>
                            <p className="text-xs text-muted-foreground">
                              {s.suggestedCategory} · Process:{" "}
                              {s.generatingProcess}
                            </p>
                          </div>
                          <Badge variant={confirmed ? "success" : "neutral"}>
                            {confirmed ? "Confirmed" : "Hypothetical suggestion"}
                          </Badge>
                        </div>

                        <p className="text-xs leading-relaxed text-ink-secondary">
                          {s.whyGenerated}
                        </p>

                        <div className="rounded-lg border border-border bg-background p-3 text-xs space-y-2">
                          <p className="text-foreground">
                            <strong>Possible condition (verify):</strong>{" "}
                            {s.hypotheticalCondition}
                          </p>
                          <p className="text-ink-secondary">
                            <strong>Potential industries (AI-suggested, not registered buyers):</strong>{" "}
                            {s.potentialIndustries.join(", ")}
                          </p>
                          <p className="text-ink-secondary">
                            <strong>Applications:</strong>{" "}
                            {s.potentialApplications.join(" · ")}
                          </p>
                          <p className="text-ink-secondary">
                            <strong>Processing:</strong>{" "}
                            {s.processingRequirements.join(" · ")}
                          </p>
                          <p className="text-warning">
                            <strong>Contamination &amp; safety notes:</strong>{" "}
                            {s.contaminationAndSafetyNotes.join(" · ")}
                          </p>
                        </div>

                        {unsureOpen[rec.id] && !confirmed ? (
                          <div className="rounded-lg border border-warning/30 bg-[#FEF9EC] p-3 text-xs text-foreground">
                            <p className="font-semibold">
                              What to inspect before confirming:
                            </p>
                            <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-secondary">
                              {s.verificationChecklist.map((item) => (
                                <li key={item}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                        {!confirmed ? (
                          <>
                            <Button
                              size="sm"
                              disabled={actionBusyId === rec.id}
                              onClick={() =>
                                handleWasteDecision(rec, "confirmed")
                              }
                            >
                              <CheckCircle2 className="size-3.5" />
                              Yes, we generate this
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setUnsureOpen((prev) => ({
                                  ...prev,
                                  [rec.id]: !prev[rec.id],
                                }))
                              }
                            >
                              <HelpCircle className="size-3.5" />
                              Unsure
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={actionBusyId === rec.id}
                              onClick={() =>
                                handleWasteDecision(rec, "dismissed")
                              }
                            >
                              <X className="size-3.5" />
                              Not generated
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              nativeButton={false}
                              render={
                                <Link href={`/listings/new?fromRec=${rec.id}`} />
                              }
                            >
                              Create draft listing
                              <ArrowRight className="size-3.5" />
                            </Button>
                            <span className="text-[0.7rem] text-muted-foreground">
                              Enter actual stock, unit, MOQ &amp; price manually
                            </span>
                          </>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          ) : !wLoading ? (
            <EmptyState
              icon={<Sparkles className="size-5" />}
              title="No waste discovery suggestions yet"
              description="Review your operational profile above, accept the AI notice, and generate hypothetical waste-stream suggestions."
            />
          ) : null}

          {wLiveReqs.length > 0 ? (
            <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-heading text-base font-semibold text-forest">
                    Actual published buyer requirements (Database matches)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Real registered buyer demand retrieved from the reverse
                    marketplace — separate from hypothetical AI industries above.
                  </p>
                </div>
                <Badge variant="success">Live Marketplace</Badge>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {wLiveReqs.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col justify-between rounded-lg border border-border bg-background p-3.5 text-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/marketplace/requirements/${req.id}`}
                          className="font-semibold text-forest hover:underline"
                        >
                          {req.title}
                        </Link>
                        <Badge variant="neutral">{req.eligibilityLabel}</Badge>
                      </div>
                      <p className="mt-1 text-ink-secondary">
                        Seeking: {req.requested_material} ·{" "}
                        <span className="tabular-nums font-medium">
                          {formatQuantity(req.required_quantity, req.unit)}
                        </span>
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {req.business?.name ?? "Registered Buyer"} ·{" "}
                        {[req.city, req.country].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {mode === "resources" && isBuyer ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Application context for resource discovery</CardTitle>
              <CardDescription>
                Discover secondary or waste-derived materials that could serve
                your intended application. Optionally prefill from an existing
                requirement.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRunResources} className="space-y-4">
                {rError ? (
                  <Alert variant="error">
                    <AlertCircle />
                    <AlertDescription>{rError}</AlertDescription>
                  </Alert>
                ) : null}

                {buyerRequirements.length > 0 ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-req">
                      Prefill from your requirement (optional)
                    </Label>
                    <Select
                      id="rd-req"
                      value={rReqId}
                      onChange={(e) => handleSelectRequirement(e.target.value)}
                    >
                      <option value="">Start from custom application</option>
                      {buyerRequirements.map((req) => (
                        <option key={req.id} value={req.id}>
                          {req.title} ({req.required_quantity} {req.unit})
                        </option>
                      ))}
                    </Select>
                  </div>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-industry">Industry</Label>
                    <Input
                      id="rd-industry"
                      value={rIndustry}
                      onChange={(e) => setRIndustry(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-current">
                      Current / baseline material (optional)
                    </Label>
                    <Input
                      id="rd-current"
                      value={rCurrentMaterial}
                      onChange={(e) => setRCurrentMaterial(e.target.value)}
                      placeholder="e.g., Virgin kraft pulp, virgin polypropylene"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rd-app">Intended application</Label>
                  <Input
                    id="rd-app"
                    value={rApplication}
                    onChange={(e) => setRApplication(e.target.value)}
                    placeholder="e.g., Molded protective packaging trays for fragile electronics"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="rd-functional">
                    Functional requirements
                  </Label>
                  <Textarea
                    id="rd-functional"
                    rows={3}
                    value={rFunctional}
                    onChange={(e) => setRFunctional(e.target.value)}
                    placeholder="Describe cushioning, moisture tolerance, processing equipment, finish, or restrictions..."
                    required
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-qty">Required qty (optional)</Label>
                    <Input
                      id="rd-qty"
                      type="text"
                      inputMode="decimal"
                      value={rQty}
                      onChange={(e) => setRQty(e.target.value)}
                      placeholder="e.g., 500"
                      className="tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-unit">Unit</Label>
                    <MeasurementUnitSelect
                      id="rd-unit"
                      value={rUnit}
                      onChange={setRUnit}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-price">Target price/unit (optional)</Label>
                    <Input
                      id="rd-price"
                      type="text"
                      inputMode="decimal"
                      value={rPrice}
                      onChange={(e) => setRPrice(e.target.value)}
                      placeholder="Public cap"
                      className="tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-curr">Currency</Label>
                    <Select
                      id="rd-curr"
                      value={rCurrency}
                      onChange={(e) => setRCurrency(e.target.value)}
                    >
                      {CURRENCY_OPTIONS.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-activity">Business activity (optional)</Label>
                    <Textarea
                      id="rd-activity"
                      rows={2}
                      value={rActivity}
                      onChange={(e) => setRActivity(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rd-proc">Processes (optional)</Label>
                    <Textarea
                      id="rd-proc"
                      rows={2}
                      value={rProcesses}
                      onChange={(e) => setRProcesses(e.target.value)}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-background p-3.5">
                  <label className="flex items-start gap-2.5 text-xs text-ink-secondary cursor-pointer">
                    <Checkbox
                      checked={rNotice}
                      onChange={(e) => setRNotice(e.target.checked)}
                    />
                    <span>
                      I understand that the selected application details are
                      sent to an external AI provider (Google Gemini). Private
                      contact details and conventional baseline prices are never
                      sent.
                    </span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    Candidate materials are advisory and require testing before
                    industrial adoption.
                  </p>
                  <Button type="submit" disabled={rLoading || !rNotice}>
                    {rLoading ? (
                      <>
                        <Loader2 className="animate-spin" />
                        Discovering resources...
                      </>
                    ) : (
                      <>
                        <Sparkles />
                        Discover candidate resources
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {rLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-64 rounded-xl" />
              <Skeleton className="h-64 rounded-xl" />
            </div>
          ) : null}

          {rDisclaimer ? (
            <Alert variant="info">
              <Info />
              <AlertDescription>
                <strong>Advisory AI output ({rModelUsed}):</strong>{" "}
                {rDisclaimer}
              </AlertDescription>
            </Alert>
          ) : null}

          {resourceItems.length > 0 ? (
            <div className="space-y-4">
              <h2 className="font-heading text-lg font-semibold text-forest">
                Candidate secondary materials
              </h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {resourceItems.map((rec) => {
                  const c = rec.candidate;
                  return (
                    <Card key={rec.id} className="flex flex-col justify-between p-5">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-heading text-base font-semibold text-forest">
                              {c.materialName}
                            </h3>
                            <p className="text-xs text-muted-foreground">
                              {c.suggestedCategory}
                            </p>
                          </div>
                          <Badge variant="neutral">Candidate (verify)</Badge>
                        </div>
                        <p className="text-xs leading-relaxed text-ink-secondary">
                          {c.applicationFit}
                        </p>
                        <div className="rounded-lg border border-border bg-background p-3 text-xs space-y-1.5">
                          <p>
                            <strong>Functional traits:</strong>{" "}
                            {c.functionalProperties.join(" · ")}
                          </p>
                          <p className="text-ink-secondary">
                            <strong>Typical waste origins:</strong>{" "}
                            {c.potentialWasteOrigins.join(" · ")}
                          </p>
                          <p className="text-ink-secondary">
                            <strong>Source industries (hypothetical):</strong>{" "}
                            {c.typicalSourceIndustries.join(", ")}
                          </p>
                          <p className="text-ink-secondary">
                            <strong>Processing needed:</strong>{" "}
                            {c.processingRequirements.join(" · ")}
                          </p>
                          <p className="text-ink-secondary">
                            <strong>Limitations:</strong>{" "}
                            {c.compatibilityLimitations.join(" · ")}
                          </p>
                          <p className="text-warning">
                            <strong>Testing &amp; safety:</strong>{" "}
                            {[...c.testingAndVerification, ...c.safetyConsiderations].join(" · ")}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                        <Button
                          size="sm"
                          nativeButton={false}
                          render={
                            <Link href={`/requirements/new?fromRec=${rec.id}`} />
                          }
                        >
                          Create requirement draft
                          <ArrowRight className="size-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          nativeButton={false}
                          render={
                            <Link href={`/procurement/comparison?rec=${rec.id}`} />
                          }
                        >
                          Compare
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={actionBusyId === rec.id}
                          onClick={() => handleDismissResource(rec.id)}
                        >
                          <X className="size-3.5" />
                          Dismiss
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          ) : !rLoading ? (
            <EmptyState
              icon={<Store className="size-5" />}
              title="No resource discovery results yet"
              description="Describe your intended application and functional requirements above to explore secondary material candidates."
            />
          ) : null}

          {rLiveListings.length > 0 ? (
            <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-heading text-base font-semibold text-forest">
                    Actual published waste listings (Database matches)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Real active supplier stock retrieved from Resyqle —
                    deterministic MOQ and unreserved-stock rules applied.
                  </p>
                </div>
                <Badge variant="success">Live Supply</Badge>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {rLiveListings.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-border bg-background p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/marketplace/listings/${item.id}`}
                        className="font-semibold text-forest hover:underline"
                      >
                        {item.title}
                      </Link>
                      <Badge variant={item.eligible ? "success" : "neutral"}>
                        {item.eligibilityLabel}
                      </Badge>
                    </div>
                    <p className="mt-1 text-ink-secondary">
                      {item.material_name} ·{" "}
                      <span className="tabular-nums font-medium">
                        {formatMoney(item.price_per_unit, item.currency)}/
                        {item.unit}
                      </span>
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      Unreserved:{" "}
                      {formatQuantity(
                        item.unreserved_quantity ??
                          item.available_quantity - item.reserved_quantity,
                        item.unit
                      )}{" "}
                      · MOQ: {formatQuantity(item.minimum_order_quantity, item.unit)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
