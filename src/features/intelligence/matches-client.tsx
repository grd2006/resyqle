"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ClipboardList,
  Database,
  GitCompareArrows,
  Info,
  Loader2,
  Package,
  RefreshCw,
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { formatMoney, formatQuantity } from "@/lib/validation/marketplace";
import {
  refreshBusinessEmbeddingsAction,
  runSmartMatchesForListingAction,
  runSmartMatchesForRequirementAction,
} from "./actions";
import type {
  MatchRunResult,
  SmartListingMatch,
  SmartRequirementMatch,
} from "@/server/services/matching";

interface Coverage {
  embeddingModel: string;
  listingsActive: number;
  listingsIndexed: number;
  requirementsActive: number;
  requirementsIndexed: number;
}

interface MatchesClientProps {
  isProducer: boolean;
  isBuyer: boolean;
  initialMode: "buyer" | "producer";
  requirements: Array<{
    id: string;
    title: string;
    requested_material: string;
    required_quantity: number;
    unit: string;
    status: string;
  }>;
  listings: Array<{
    id: string;
    title: string;
    material_name: string;
    unreserved_quantity: number | null;
    available_quantity: number;
    reserved_quantity: number;
    minimum_order_quantity: number;
    unit: string;
    status: string;
  }>;
  initialCoverage: Coverage;
}

export function MatchesClient({
  isProducer,
  isBuyer,
  initialMode,
  requirements,
  listings,
  initialCoverage,
}: MatchesClientProps) {
  const [mode, setMode] = React.useState<"buyer" | "producer">(initialMode);
  const [reqId, setReqId] = React.useState(requirements[0]?.id ?? "");
  const [listingId, setListingId] = React.useState(listings[0]?.id ?? "");
  const [coverage, setCoverage] = React.useState<Coverage>(initialCoverage);

  const [loading, setLoading] = React.useState(false);
  const [indexing, setIndexing] = React.useState(false);
  const [indexMessage, setIndexMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const [buyerMatches, setBuyerMatches] =
    React.useState<MatchRunResult<SmartListingMatch> | null>(null);
  const [producerMatches, setProducerMatches] =
    React.useState<MatchRunResult<SmartRequirementMatch> | null>(null);

  async function handleRunMatches() {
    if (loading) return;
    setError(null);
    setLoading(true);
    try {
      if (mode === "buyer") {
        if (!reqId) {
          setError("Select one of your buyer requirements first.");
          return;
        }
        const res = await runSmartMatchesForRequirementAction(reqId);
        if (res.status === "error") setError(res.message);
        else setBuyerMatches(res);
      } else {
        if (!listingId) {
          setError("Select one of your waste listings first.");
          return;
        }
        const res = await runSmartMatchesForListingAction(listingId);
        if (res.status === "error") setError(res.message);
        else setProducerMatches(res);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRefreshEmbeddings() {
    if (indexing) return;
    setError(null);
    setIndexMessage(null);
    setIndexing(true);
    try {
      const res = await refreshBusinessEmbeddingsAction();
      if (res.status === "error") {
        setError(res.message);
      } else {
        setCoverage(res.coverage);
        const total = res.listingsIndexed + res.requirementsIndexed;
        const attempted = res.listingsAttempted + res.requirementsAttempted;
        if (attempted === 0) {
          setIndexMessage(
            "All of your active listings and requirements already have current semantic embeddings."
          );
        } else {
          setIndexMessage(
            `Indexed ${total} of ${attempted} active record(s) (batch limit: 5 per type).${res.warnings.length ? ` Note: ${res.warnings[0]}` : ""}`
          );
        }
      }
    } finally {
      setIndexing(false);
    }
  }

  const missingCount =
    Math.max(0, coverage.listingsActive - coverage.listingsIndexed) +
    Math.max(0, coverage.requirementsActive - coverage.requirementsIndexed);

  return (
    <div className="space-y-6">
      {/* Embedding Coverage Card */}
      <Card className="bg-surface-soft/50">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface text-primary border border-border">
              <Database className="size-4" />
            </span>
            <div className="text-xs">
              <p className="font-semibold text-forest">
                Semantic Search Index ({coverage.embeddingModel})
              </p>
              <p className="mt-0.5 text-ink-secondary tabular-nums">
                Active listings indexed: {coverage.listingsIndexed}/
                {coverage.listingsActive} · Active requirements indexed:{" "}
                {coverage.requirementsIndexed}/{coverage.requirementsActive}
              </p>
              <p className="mt-0.5 text-muted-foreground">
                Matching always enforces MOQ, unreserved stock, unit
                compatibility, and currency rules regardless of similarity.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={indexing}
            onClick={handleRefreshEmbeddings}
          >
            {indexing ? (
              <>
                <Loader2 className="animate-spin" />
                Indexing...
              </>
            ) : (
              <>
                <RefreshCw />
                {missingCount > 0
                  ? `Index missing (${Math.min(missingCount, 10)})`
                  : "Check embeddings"}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {indexMessage ? (
        <Alert variant="info">
          <Info />
          <AlertDescription>{indexMessage}</AlertDescription>
        </Alert>
      ) : null}

      {isBuyer && isProducer ? (
        <div
          role="tablist"
          aria-label="Matching direction"
          className="inline-flex rounded-xl border border-border bg-surface p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "buyer"}
            onClick={() => {
              setMode("buyer");
              setError(null);
            }}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === "buyer"
                ? "bg-forest text-on-dark"
                : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
            )}
          >
            <ClipboardList className="size-4" />
            Find Suppliers for Requirement
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "producer"}
            onClick={() => {
              setMode("producer");
              setError(null);
            }}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === "producer"
                ? "bg-forest text-on-dark"
                : "text-ink-secondary hover:bg-surface-secondary hover:text-foreground"
            )}
          >
            <Package className="size-4" />
            Find Buyers for Listing
          </button>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            {mode === "buyer"
              ? "Select buyer requirement"
              : "Select waste listing"}
          </CardTitle>
          <CardDescription>
            {mode === "buyer"
              ? "Retrieves published cross-business listings satisfying MOQ, unreserved stock, compatible units, and any explicit target price cap."
              : "Retrieves published cross-business buyer requirements whose required quantity fits within your listing MOQ and unreserved stock."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <Alert variant="error">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {mode === "buyer" ? (
            requirements.length > 0 ? (
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-64 flex-1 space-y-1.5">
                  <Label htmlFor="sm-req">Requirement</Label>
                  <Select
                    id="sm-req"
                    value={reqId}
                    onChange={(e) => setReqId(e.target.value)}
                  >
                    {requirements.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} — {r.required_quantity} {r.unit} ({r.status})
                      </option>
                    ))}
                  </Select>
                </div>
                <Button onClick={handleRunMatches} disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Matching...
                    </>
                  ) : (
                    <>
                      <GitCompareArrows />
                      Find eligible matches
                    </>
                  )}
                </Button>
              </div>
            ) : (
              <EmptyState
                icon={<ClipboardList className="size-5" />}
                title="No buyer requirements yet"
                description="Create a buyer requirement first to find eligible supplier listings."
                action={
                  <Button
                    size="sm"
                    nativeButton={false}
                    render={<Link href="/requirements/new" />}
                  >
                    Post requirement
                  </Button>
                }
              />
            )
          ) : listings.length > 0 ? (
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-64 flex-1 space-y-1.5">
                <Label htmlFor="sm-listing">Waste listing</Label>
                <Select
                  id="sm-listing"
                  value={listingId}
                  onChange={(e) => setListingId(e.target.value)}
                >
                  {listings.map((l) => {
                    const unreserved =
                      l.unreserved_quantity ??
                      Math.max(0, l.available_quantity - l.reserved_quantity);
                    return (
                      <option key={l.id} value={l.id}>
                        {l.title} — Unreserved {unreserved} {l.unit} / MOQ{" "}
                        {l.minimum_order_quantity} {l.unit} ({l.status})
                      </option>
                    );
                  })}
                </Select>
              </div>
              <Button onClick={handleRunMatches} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Matching...
                  </>
                ) : (
                  <>
                    <GitCompareArrows />
                    Find eligible buyers
                  </>
                )}
              </Button>
            </div>
          ) : (
            <EmptyState
              icon={<Package className="size-5" />}
              title="No waste listings yet"
              description="Create a waste listing first to find eligible buyer requirements."
              action={
                <Button
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/listings/new" />}
                >
                  Create listing
                </Button>
              }
            />
          )}
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : null}

      {mode === "buyer" && buyerMatches ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-semibold text-forest">
              Eligible supplier listings ({buyerMatches.items.length})
            </h2>
            <Badge
              variant={
                buyerMatches.retrievalMode === "hybrid" ? "success" : "warning"
              }
            >
              {buyerMatches.retrievalMode === "hybrid"
                ? "Semantic + Deterministic"
                : "Keyword & Category Fallback"}
            </Badge>
          </div>
          {buyerMatches.notice ? (
            <Alert variant="info">
              <Info />
              <AlertDescription>{buyerMatches.notice}</AlertDescription>
            </Alert>
          ) : null}
          {buyerMatches.items.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {buyerMatches.items.map((m) => (
                <Card key={m.listingId} className="p-5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/marketplace/listings/${m.listingId}`}
                        className="font-heading text-base font-semibold text-forest hover:underline"
                      >
                        {m.title}
                      </Link>
                      {m.similarity !== null ? (
                        <Badge variant="soft" className="tabular-nums">
                          Similarity {m.similarity.toFixed(2)}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs font-medium text-ink-secondary">
                      {m.materialName} · {m.businessName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {m.explanation}
                    </p>
                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-2.5 text-xs">
                      <div>
                        <p className="text-muted-foreground">Price</p>
                        <p className="font-semibold tabular-nums text-forest">
                          {formatMoney(m.pricePerUnit, m.currency)}/{m.unit}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Unreserved stock</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {formatQuantity(m.unreservedQuantity, m.unit)}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-border flex items-center justify-between gap-2">
                    <span className="text-[0.7rem] text-muted-foreground">
                      {m.location}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        nativeButton={false}
                        render={
                          <Link
                            href={`/exchanges/new?listing=${m.listingId}&requirement=${reqId}`}
                          />
                        }
                      >
                        Request exchange
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        nativeButton={false}
                        render={
                          <Link
                            href={`/procurement/calculator?listing=${m.listingId}&requirement=${reqId}`}
                          />
                        }
                      >
                        Calculate cost
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        nativeButton={false}
                        render={<Link href={`/marketplace/listings/${m.listingId}`} />}
                      >
                        Inspect
                        <ArrowRight className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<GitCompareArrows className="size-5" />}
              title="No eligible supplier listings found"
              description="No published cross-business listings satisfied the required quantity, unit compatibility, MOQ, unreserved stock, and price constraints."
            />
          )}
        </div>
      ) : null}

      {mode === "producer" && producerMatches ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-semibold text-forest">
              Eligible buyer requirements ({producerMatches.items.length})
            </h2>
            <Badge
              variant={
                producerMatches.retrievalMode === "hybrid"
                  ? "success"
                  : "warning"
              }
            >
              {producerMatches.retrievalMode === "hybrid"
                ? "Semantic + Deterministic"
                : "Keyword & Category Fallback"}
            </Badge>
          </div>
          {producerMatches.notice ? (
            <Alert variant="info">
              <Info />
              <AlertDescription>{producerMatches.notice}</AlertDescription>
            </Alert>
          ) : null}
          {producerMatches.items.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {producerMatches.items.map((m) => (
                <Card
                  key={m.requirementId}
                  className="p-5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/marketplace/requirements/${m.requirementId}`}
                        className="font-heading text-base font-semibold text-forest hover:underline"
                      >
                        {m.title}
                      </Link>
                      {m.similarity !== null ? (
                        <Badge variant="soft" className="tabular-nums">
                          Similarity {m.similarity.toFixed(2)}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs font-medium text-ink-secondary">
                      Seeking: {m.requestedMaterial} · {m.businessName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {m.explanation}
                    </p>
                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-2.5 text-xs">
                      <div>
                        <p className="text-muted-foreground">Required qty</p>
                        <p className="font-semibold tabular-nums text-forest">
                          {formatQuantity(m.requiredQuantity, m.unit)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Public target</p>
                        <p className="font-semibold tabular-nums text-foreground">
                          {m.targetPricePerUnit !== null
                            ? `${formatMoney(m.targetPricePerUnit, m.currency)}/${m.unit}`
                            : "Open"}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-border flex items-center justify-between gap-2">
                    <span className="text-[0.7rem] text-muted-foreground">
                      {m.location}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={
                        <Link
                          href={`/marketplace/requirements/${m.requirementId}`}
                        />
                      }
                    >
                      Inspect requirement
                      <ArrowRight className="size-3.5" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<GitCompareArrows className="size-5" />}
              title="No eligible buyer requirements found"
              description="No published cross-business requirements fit this listing's compatible unit, MOQ, and unreserved stock."
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
