"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Info,
  Loader2,
  Waypoints,
  X,
} from "lucide-react";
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
  runMaterialSubstitutionAction,
  updateRecommendationStatusAction,
  type LiveListingOpportunity,
  type PersistedSubstitutionRecommendation,
} from "./actions";

const FUNCTIONAL_HINTS = [
  "Mechanical strength",
  "Flexibility",
  "Thermal resistance",
  "Electrical insulation",
  "Moisture resistance",
  "Chemical resistance",
  "Surface finish",
  "Injection molding",
];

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

interface ListingSummary {
  id: string;
  title: string;
  material_name: string;
}

export function AlternativesClient({
  buyerRequirements,
  referenceListings,
  initialHistory,
}: {
  buyerRequirements: RequirementSummary[];
  referenceListings: ListingSummary[];
  initialHistory: PersistedSubstitutionRecommendation[];
}) {
  const [reqId, setReqId] = React.useState("");
  const [listingId, setListingId] = React.useState("");
  const [originalMaterial, setOriginalMaterial] = React.useState("");
  const [intendedApplication, setIntendedApplication] = React.useState("");
  const [functionalRequirements, setFunctionalRequirements] =
    React.useState("");
  const [restrictions, setRestrictions] = React.useState("");
  const [safetyCritical, setSafetyCritical] = React.useState(false);
  const [requiredQuantity, setRequiredQuantity] = React.useState("");
  const [unit, setUnit] = React.useState("kg");
  const [targetPrice, setTargetPrice] = React.useState("");
  const [currency, setCurrency] = React.useState("USD");
  const [noticeAccepted, setNoticeAccepted] = React.useState(false);

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [disclaimer, setDisclaimer] = React.useState<string | null>(null);
  const [safetyNotice, setSafetyNotice] = React.useState<string | null>(null);
  const [modelUsed, setModelUsed] = React.useState<string | null>(null);
  const [items, setItems] =
    React.useState<PersistedSubstitutionRecommendation[]>(initialHistory);
  const [liveListings, setLiveListings] = React.useState<
    LiveListingOpportunity[]
  >([]);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  function handleSelectRequirement(id: string) {
    setReqId(id);
    const req = buyerRequirements.find((r) => r.id === id);
    if (!req) return;
    setOriginalMaterial(req.requested_material);
    setIntendedApplication(req.intended_application);
    setFunctionalRequirements(req.description);
    setRequiredQuantity(String(req.required_quantity));
    setUnit(req.unit);
    setTargetPrice(
      req.target_price_per_unit !== null ? String(req.target_price_per_unit) : ""
    );
    setCurrency(req.currency);
  }

  function appendHint(hint: string) {
    setFunctionalRequirements((prev) =>
      prev.toLowerCase().includes(hint.toLowerCase())
        ? prev
        : prev.trim()
          ? `${prev.trim()}, ${hint}`
          : hint
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await runMaterialSubstitutionAction({
        sourceRequirementId: reqId || "",
        sourceListingId: listingId || "",
        originalMaterial,
        intendedApplication,
        functionalRequirements,
        restrictions,
        safetyCritical,
        requiredQuantity,
        unit: (requiredQuantity ? unit : "") as
          | ""
          | "g"
          | "kg"
          | "t"
          | "ml"
          | "l"
          | "m3"
          | "unit",
        targetPricePerUnit: targetPrice,
        currency: targetPrice ? currency : "",
        aiNoticeAccepted: noticeAccepted as true,
      });
      if (res.status === "error") {
        setError(res.message);
      } else {
        setItems((prev) => [...res.recommendations, ...prev]);
        setLiveListings(res.liveListings);
        setSafetyNotice(res.safetyCriticalNotice);
        setDisclaimer(res.disclaimer);
        setModelUsed(res.modelUsed);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDismiss(id: string) {
    setBusyId(id);
    try {
      const res = await updateRecommendationStatusAction(id, "dismissed");
      if (res.status === "success") {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Functional substitution request</CardTitle>
          <CardDescription>
            Describe what the material needs to do — not just its name — to
            explore alternative industrial materials and potential trade-offs.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error ? (
              <Alert variant="error">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              {buyerRequirements.length > 0 ? (
                <div className="space-y-1.5">
                  <Label htmlFor="alt-req">
                    From existing requirement (optional)
                  </Label>
                  <Select
                    id="alt-req"
                    value={reqId}
                    onChange={(e) => handleSelectRequirement(e.target.value)}
                  >
                    <option value="">Manual input</option>
                    {buyerRequirements.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}
              {referenceListings.length > 0 ? (
                <div className="space-y-1.5">
                  <Label htmlFor="alt-listing">
                    Reference marketplace listing (optional)
                  </Label>
                  <Select
                    id="alt-listing"
                    value={listingId}
                    onChange={(e) => setListingId(e.target.value)}
                  >
                    <option value="">None</option>
                    {referenceListings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} ({l.material_name})
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="alt-orig">Original material</Label>
                <Input
                  id="alt-orig"
                  value={originalMaterial}
                  onChange={(e) => setOriginalMaterial(e.target.value)}
                  placeholder="e.g., Virgin ABS resin, phenolic board, virgin aluminum"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="alt-app">Intended application</Label>
                <Input
                  id="alt-app"
                  value={intendedApplication}
                  onChange={(e) => setIntendedApplication(e.target.value)}
                  placeholder="e.g., Non-safety-critical injection-molded enclosures"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="alt-func">Functional requirements</Label>
              <div className="flex flex-wrap gap-1.5 pb-1">
                {FUNCTIONAL_HINTS.map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => appendHint(hint)}
                    className="cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 text-[0.7rem] text-ink-secondary transition-colors hover:border-primary/40 hover:bg-surface-soft hover:text-forest"
                  >
                    + {hint}
                  </button>
                ))}
              </div>
              <Textarea
                id="alt-func"
                rows={3}
                value={functionalRequirements}
                onChange={(e) => setFunctionalRequirements(e.target.value)}
                placeholder="Describe strength, finish, heat/moisture tolerance, tooling compatibility..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="alt-restrict">
                Restrictions &amp; exclusions (optional)
              </Label>
              <Input
                id="alt-restrict"
                value={restrictions}
                onChange={(e) => setRestrictions(e.target.value)}
                placeholder="e.g., No halogenated flame retardants, avoid high-odor materials"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="alt-qty">Required qty (optional)</Label>
                <Input
                  id="alt-qty"
                  type="text"
                  inputMode="decimal"
                  value={requiredQuantity}
                  onChange={(e) => setRequiredQuantity(e.target.value)}
                  placeholder="e.g., 250"
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="alt-unit">Unit</Label>
                <MeasurementUnitSelect
                  id="alt-unit"
                  value={unit}
                  onChange={setUnit}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="alt-price">Target price/unit (optional)</Label>
                <Input
                  id="alt-price"
                  type="text"
                  inputMode="decimal"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(e.target.value)}
                  placeholder="Public cap"
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="alt-curr">Currency</Label>
                <Select
                  id="alt-curr"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCY_OPTIONS.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
              <Checkbox
                checked={safetyCritical}
                onChange={(e) => setSafetyCritical(e.target.checked)}
              />
              <span>
                This application is safety-critical, structural, food-contact,
                or regulated.
              </span>
            </label>

            <div className="rounded-lg border border-border bg-background p-3.5">
              <label className="flex items-start gap-2.5 text-xs text-ink-secondary cursor-pointer">
                <Checkbox
                  checked={noticeAccepted}
                  onChange={(e) => setNoticeAccepted(e.target.checked)}
                />
                <span>
                  I understand this substitution request is sent to an external
                  AI provider (Google Gemini). No private contacts or
                  conventional baseline prices are transmitted.
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Alternatives are never certified as drop-in replacements without
                testing.
              </p>
              <Button type="submit" disabled={loading || !noticeAccepted}>
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Generating alternatives...
                  </>
                ) : (
                  <>
                    <Waypoints />
                    Generate alternatives
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : null}

      {safetyNotice ? (
        <Alert variant="warning">
          <AlertTriangle />
          <AlertDescription>{safetyNotice}</AlertDescription>
        </Alert>
      ) : null}

      {disclaimer ? (
        <Alert variant="info">
          <Info />
          <AlertDescription>
            <strong>Advisory AI output ({modelUsed}):</strong> {disclaimer}
          </AlertDescription>
        </Alert>
      ) : null}

      {items.length > 0 ? (
        <div className="space-y-4">
          <h2 className="font-heading text-lg font-semibold text-forest">
            Potential alternative materials
          </h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {items.map((rec) => {
              const a = rec.alternative;
              return (
                <Card key={rec.id} className="flex flex-col justify-between p-5">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-heading text-base font-semibold text-forest">
                          {a.alternativeMaterial}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {a.suggestedCategory}
                        </p>
                      </div>
                      <Badge
                        variant={
                          a.maySourceFromIndustrialWaste ? "soft" : "neutral"
                        }
                      >
                        {a.maySourceFromIndustrialWaste
                          ? "Waste-sourceable"
                          : "Verify origin"}
                      </Badge>
                    </div>

                    <p className="text-xs text-ink-secondary">
                      {a.wasteSourceNotes}
                    </p>

                    <div className="rounded-lg border border-border bg-background p-3 text-xs space-y-1.5">
                      <p>
                        <strong>Similarities:</strong>{" "}
                        {a.functionalSimilarities.join(" · ")}
                      </p>
                      <p className="text-ink-secondary">
                        <strong>Key differences:</strong>{" "}
                        {a.importantDifferences.join(" · ")}
                      </p>
                      <p className="text-ink-secondary">
                        <strong>Suitable for:</strong>{" "}
                        {a.suitableApplications.join(" · ")}
                      </p>
                      <p className="text-warning">
                        <strong>Avoid / unsuitable:</strong>{" "}
                        {a.unsuitableApplications.join(" · ")}
                      </p>
                      <p className="text-ink-secondary">
                        <strong>Processing:</strong>{" "}
                        {a.requiredProcessing.join(" · ")}
                      </p>
                      <p className="text-ink-secondary">
                        <strong>Trade-offs:</strong> {a.tradeOffs.join(" · ")}
                      </p>
                      <p className="text-foreground">
                        <strong>Testing required:</strong>{" "}
                        {a.testingRequirements.join(" · ")}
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
                      Post requirement draft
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
                      Compare side by side
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === rec.id}
                      onClick={() => handleDismiss(rec.id)}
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
      ) : !loading ? (
        <EmptyState
          icon={<Waypoints className="size-5" />}
          title="No material alternatives generated yet"
          description="Specify an original material, intended application, and functional requirements above to explore alternatives."
        />
      ) : null}

      {liveListings.length > 0 ? (
        <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-base font-semibold text-forest">
                Matching published marketplace listings
              </h2>
              <p className="text-xs text-muted-foreground">
                Real supplier listings retrieved from PostgreSQL — prices and
                quantities reflect live records only.
              </p>
            </div>
            <Badge variant="success">Live Supply</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {liveListings.map((item) => (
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
                  )}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
