"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MeasurementUnitSelect } from "./status-badge";
import { INDUSTRY_OPTIONS } from "@/lib/validation/business";
import {
  CURRENCY_OPTIONS,
  DECIMAL_4_REGEX,
  MATERIAL_CATEGORIES,
  formatMoney,
  formatQuantity,
  validateDemandFilters,
  type MarketplaceFilters,
} from "@/lib/validation/marketplace";

interface DraftFilterState {
  q: string;
  category: string;
  industry: string;
  location: string;
  unit: string;
  qty: string;
  minQty: string;
  maxQty: string;
  currency: string;
  maxPrice: string;
  minPrice: string;
  sort: MarketplaceFilters["sort"];
}

function filtersToDraft(filters: MarketplaceFilters): DraftFilterState {
  return {
    q: filters.q,
    category: filters.category,
    industry: filters.industry,
    location: filters.location,
    unit: filters.unit,
    qty: filters.requiredQuantity !== null ? String(filters.requiredQuantity) : "",
    minQty: filters.rawMinQty,
    maxQty: filters.rawMaxQty,
    currency: filters.currency,
    maxPrice: filters.maxPrice !== null ? String(filters.maxPrice) : "",
    minPrice: filters.rawMinPrice,
    sort: filters.sort,
  };
}

export function MarketplaceFiltersBar({
  filters,
  totalResults,
  hasActiveFilters,
}: {
  filters: MarketplaceFilters;
  totalResults: number;
  hasActiveFilters: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = React.useState<DraftFilterState>(() =>
    filtersToDraft(filters)
  );
  const [validationError, setValidationError] = React.useState<string | null>(
    null
  );

  function setField<K extends keyof DraftFilterState>(
    key: K,
    value: DraftFilterState[K]
  ) {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (filters.view === "demand") {
        // Reset dependent numeric sorts if their required unit/currency is cleared.
        if (key === "unit" && !value) {
          if (
            next.sort === "qty_desc" ||
            next.sort === "qty_asc" ||
            next.sort === "price_asc" ||
            next.sort === "price_desc"
          ) {
            next.sort = "recent";
          }
        }
        if (key === "currency" && !value) {
          if (next.sort === "price_asc" || next.sort === "price_desc") {
            next.sort = "recent";
          }
        }
      }
      return next;
    });
    if (validationError) setValidationError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedQty = draft.qty.trim();
    const trimmedMaxPrice = draft.maxPrice.trim();
    const trimmedMinQty = draft.minQty.trim();
    const trimmedMaxQty = draft.maxQty.trim();
    const trimmedMinPrice = draft.minPrice.trim();

    if (filters.view === "supply" && trimmedQty) {
      if (!DECIMAL_4_REGEX.test(trimmedQty) || Number(trimmedQty) <= 0) {
        setValidationError(
          "Required quantity must be a positive number with up to 4 decimal places."
        );
        return;
      }
      if (!draft.unit) {
        setValidationError(
          "Select a measurement unit before applying a required quantity eligibility filter."
        );
        return;
      }
    }

    if (filters.view === "supply" && trimmedMaxPrice) {
      if (
        !DECIMAL_4_REGEX.test(trimmedMaxPrice) ||
        Number(trimmedMaxPrice) < 0
      ) {
        setValidationError(
          "Maximum price must be 0 or greater with up to 4 decimal places."
        );
        return;
      }
      if (!draft.currency) {
        setValidationError(
          "Select a currency before applying a maximum price filter."
        );
        return;
      }
    }

    if (filters.view === "demand") {
      const check = validateDemandFilters({
        rawUnit: draft.unit,
        rawCurrency: draft.currency,
        rawMinQty: trimmedMinQty,
        rawMaxQty: trimmedMaxQty,
        rawMinPrice: trimmedMinPrice,
        rawSort: draft.sort,
      });
      if (check.error) {
        setValidationError(check.error);
        return;
      }
    }

    setValidationError(null);

    const sp = new URLSearchParams();
    sp.set("view", filters.view);
    if (draft.q.trim()) sp.set("q", draft.q.trim());
    if (draft.category) sp.set("category", draft.category);
    if (draft.industry) sp.set("industry", draft.industry);
    if (draft.location.trim()) sp.set("location", draft.location.trim());
    if (draft.unit) sp.set("unit", draft.unit);
    if (filters.view === "supply" && trimmedQty) sp.set("qty", trimmedQty);
    if (filters.view === "demand" && trimmedMinQty) {
      sp.set("minQty", trimmedMinQty);
    }
    if (filters.view === "demand" && trimmedMaxQty) {
      sp.set("maxQty", trimmedMaxQty);
    }
    if (draft.currency) sp.set("currency", draft.currency);
    if (filters.view === "supply" && trimmedMaxPrice) {
      sp.set("maxPrice", trimmedMaxPrice);
    }
    if (filters.view === "demand" && trimmedMinPrice) {
      sp.set("minPrice", trimmedMinPrice);
    }
    if (draft.sort !== "recent") sp.set("sort", draft.sort);

    router.push(`/marketplace?${sp.toString()}`);
  }

  function handleClear() {
    setValidationError(null);
    setDraft({
      q: "",
      category: "",
      industry: "",
      location: "",
      unit: "",
      qty: "",
      minQty: "",
      maxQty: "",
      currency: "",
      maxPrice: "",
      minPrice: "",
      sort: "recent",
    });
    router.push(`/marketplace?view=${filters.view}`);
  }

  const missingUnitForQtyUrl =
    filters.view === "supply" &&
    filters.requiredQuantity !== null &&
    !filters.unit;
  const missingCurrencyForPriceUrl =
    filters.view === "supply" &&
    filters.maxPrice !== null &&
    !filters.currency;

  const activeAlert =
    validationError ??
    (filters.view === "demand" ? filters.demandFilterError : null) ??
    (missingUnitForQtyUrl
      ? "Select a measurement unit before applying a required quantity eligibility filter."
      : missingCurrencyForPriceUrl
        ? "Select a currency before applying a maximum price filter."
        : null);

  const isDemandQtyInvalid =
    filters.view === "demand" &&
    Boolean(draft.minQty.trim() || draft.maxQty.trim()) &&
    !draft.unit;
  const isDemandPriceMissingUnit =
    filters.view === "demand" && Boolean(draft.minPrice.trim()) && !draft.unit;
  const isDemandPriceMissingCurrency =
    filters.view === "demand" &&
    Boolean(draft.minPrice.trim()) &&
    !draft.currency;

  const hasDemandQtyBadge =
    filters.view === "demand" &&
    !filters.demandFilterError &&
    Boolean(filters.unit) &&
    (filters.minRequiredQuantity !== null ||
      filters.maxRequiredQuantity !== null);
  const demandQtyBadgeText = (() => {
    if (!hasDemandQtyBadge || !filters.unit) return "";
    if (
      filters.minRequiredQuantity !== null &&
      filters.maxRequiredQuantity !== null
    ) {
      return `Demand: ${filters.minRequiredQuantity.toLocaleString("en-US", { maximumFractionDigits: 4 })}–${formatQuantity(filters.maxRequiredQuantity, filters.unit)}`;
    }
    if (filters.minRequiredQuantity !== null) {
      return `Demand: ≥ ${formatQuantity(filters.minRequiredQuantity, filters.unit)}`;
    }
    return `Demand: ≤ ${formatQuantity(filters.maxRequiredQuantity!, filters.unit)}`;
  })();

  const hasAnyDraftValue = Boolean(
    hasActiveFilters ||
      draft.q ||
      draft.category ||
      draft.industry ||
      draft.location ||
      draft.unit ||
      draft.qty ||
      draft.minQty ||
      draft.maxQty ||
      draft.currency ||
      draft.maxPrice ||
      draft.minPrice ||
      draft.sort !== "recent"
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-4 rounded-xl border border-border bg-surface p-4 shadow-xs"
    >
      {activeAlert ? (
        <Alert variant="warning">
          <AlertCircle />
          <AlertDescription>{activeAlert}</AlertDescription>
        </Alert>
      ) : null}

      {filters.view === "supply" ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1 sm:col-span-2">
            <Label htmlFor="mp-q" className="text-xs text-muted-foreground">
              Search
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="mp-q"
                name="q"
                value={draft.q}
                onChange={(e) => setField("q", e.target.value)}
                placeholder="Material name, listing title, or description..."
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label
              htmlFor="mp-category"
              className="text-xs text-muted-foreground"
            >
              Material category
            </Label>
            <Select
              id="mp-category"
              name="category"
              value={draft.category}
              onChange={(e) => setField("category", e.target.value)}
            >
              <option value="">All categories</option>
              {MATERIAL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <Label
              htmlFor="mp-industry"
              className="text-xs text-muted-foreground"
            >
              Business industry
            </Label>
            <Select
              id="mp-industry"
              name="industry"
              value={draft.industry}
              onChange={(e) => setField("industry", e.target.value)}
            >
              <option value="">All industries</option>
              {INDUSTRY_OPTIONS.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1">
            <Label
              htmlFor="mp-location"
              className="text-xs text-muted-foreground"
            >
              Public location
            </Label>
            <Input
              id="mp-location"
              name="location"
              value={draft.location}
              onChange={(e) => setField("location", e.target.value)}
              placeholder="City, state, or country"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="mp-unit" className="text-xs text-muted-foreground">
              Unit
            </Label>
            <MeasurementUnitSelect
              id="mp-unit"
              name="unit"
              value={draft.unit}
              onChange={(value) => setField("unit", value)}
              includeEmpty
              emptyLabel="Any unit"
              ariaInvalid={Boolean(draft.qty.trim() && !draft.unit)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="mp-qty" className="text-xs text-muted-foreground">
              Required qty (eligibility check)
            </Label>
            <Input
              id="mp-qty"
              name="qty"
              type="text"
              inputMode="decimal"
              value={draft.qty}
              onChange={(e) => setField("qty", e.target.value)}
              placeholder="Select unit too"
              className="tabular-nums"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label
                htmlFor="mp-currency"
                className="text-xs text-muted-foreground"
              >
                Currency
              </Label>
              <Select
                id="mp-currency"
                name="currency"
                value={draft.currency}
                onChange={(e) => setField("currency", e.target.value)}
                aria-invalid={Boolean(draft.maxPrice.trim() && !draft.currency)}
              >
                <option value="">Any</option>
                {CURRENCY_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label
                htmlFor="mp-max-price"
                className="text-xs text-muted-foreground"
              >
                Max price
              </Label>
              <Input
                id="mp-max-price"
                name="maxPrice"
                type="text"
                inputMode="decimal"
                value={draft.maxPrice}
                onChange={(e) => setField("maxPrice", e.target.value)}
                placeholder="Per unit"
                className="tabular-nums"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Row 1: Search (2 cols) + Material category + Business industry */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="mp-q" className="text-xs text-muted-foreground">
                Search
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="mp-q"
                  name="q"
                  value={draft.q}
                  onChange={(e) => setField("q", e.target.value)}
                  placeholder="Desired material, application, or description..."
                  className="pl-9"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="mp-category"
                className="text-xs text-muted-foreground"
              >
                Material category
              </Label>
              <Select
                id="mp-category"
                name="category"
                value={draft.category}
                onChange={(e) => setField("category", e.target.value)}
              >
                <option value="">All categories</option>
                {MATERIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="mp-industry"
                className="text-xs text-muted-foreground"
              >
                Business industry
              </Label>
              <Select
                id="mp-industry"
                name="industry"
                value={draft.industry}
                onChange={(e) => setField("industry", e.target.value)}
              >
                <option value="">All industries</option>
                {INDUSTRY_OPTIONS.map((ind) => (
                  <option key={ind} value={ind}>
                    {ind}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Row 2: Public location (2 cols) + Unit + Currency */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1 sm:col-span-2">
              <Label
                htmlFor="mp-location"
                className="text-xs text-muted-foreground"
              >
                Public location
              </Label>
              <Input
                id="mp-location"
                name="location"
                value={draft.location}
                onChange={(e) => setField("location", e.target.value)}
                placeholder="City, state, or country"
              />
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="mp-unit"
                className="text-xs text-muted-foreground"
              >
                Unit
              </Label>
              <MeasurementUnitSelect
                id="mp-unit"
                name="unit"
                value={draft.unit}
                onChange={(value) => setField("unit", value)}
                includeEmpty
                emptyLabel="Any unit"
                ariaInvalid={isDemandQtyInvalid || isDemandPriceMissingUnit}
              />
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="mp-currency"
                className="text-xs text-muted-foreground"
              >
                Currency
              </Label>
              <Select
                id="mp-currency"
                name="currency"
                value={draft.currency}
                onChange={(e) => setField("currency", e.target.value)}
                aria-invalid={isDemandPriceMissingCurrency}
              >
                <option value="">All currencies</option>
                {CURRENCY_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Row 3: Min demand qty + Max demand qty + Min target price / unit */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label
                htmlFor="mp-min-qty"
                className="text-xs text-muted-foreground"
              >
                Min demand qty{draft.unit ? ` (${draft.unit})` : ""}
              </Label>
              <Input
                id="mp-min-qty"
                name="minQty"
                type="text"
                inputMode="decimal"
                value={draft.minQty}
                onChange={(e) => setField("minQty", e.target.value)}
                placeholder={
                  draft.unit ? `Min in ${draft.unit}` : "Select unit first"
                }
                aria-invalid={isDemandQtyInvalid}
                className="tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="mp-max-qty"
                className="text-xs text-muted-foreground"
              >
                Max demand qty{draft.unit ? ` (${draft.unit})` : ""}
              </Label>
              <Input
                id="mp-max-qty"
                name="maxQty"
                type="text"
                inputMode="decimal"
                value={draft.maxQty}
                onChange={(e) => setField("maxQty", e.target.value)}
                placeholder={
                  draft.unit ? `Max in ${draft.unit}` : "Select unit first"
                }
                aria-invalid={isDemandQtyInvalid}
                className="tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <Label
                htmlFor="mp-min-price"
                className="text-xs text-muted-foreground"
              >
                Min target price
                {draft.currency && draft.unit
                  ? ` (${draft.currency}/${draft.unit})`
                  : " (per unit)"}
              </Label>
              <Input
                id="mp-min-price"
                name="minPrice"
                type="text"
                inputMode="decimal"
                value={draft.minPrice}
                onChange={(e) => setField("minPrice", e.target.value)}
                placeholder={
                  draft.currency && draft.unit
                    ? `Min ${draft.currency}/${draft.unit}`
                    : "Select currency & unit"
                }
                aria-invalid={
                  isDemandPriceMissingUnit || isDemandPriceMissingCurrency
                }
                className="tabular-nums"
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="tabular-nums font-medium text-foreground">
            {totalResults}
          </span>{" "}
          {filters.view === "supply" ? "resource listing" : "buyer requirement"}
          {totalResults === 1 ? "" : "s"}
          {filters.view === "supply" &&
          filters.requiredQuantity !== null &&
          filters.unit ? (
            <Badge variant="soft">
              Filtered: {formatQuantity(filters.requiredQuantity, filters.unit)}{" "}
              eligible
            </Badge>
          ) : null}
          {hasDemandQtyBadge ? (
            <Badge variant="soft">{demandQtyBadgeText}</Badge>
          ) : null}
          {filters.view === "demand" &&
          !filters.demandFilterError &&
          filters.minTargetPrice !== null &&
          filters.currency &&
          filters.unit ? (
            <Badge variant="soft">
              Target ≥ {formatMoney(filters.minTargetPrice, filters.currency)}/
              {filters.unit}
            </Badge>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filters.view === "supply" ? (
            <Select
              name="sort"
              value={draft.sort}
              onChange={(e) =>
                setField("sort", e.target.value as MarketplaceFilters["sort"])
              }
              aria-label="Sort results"
              className="h-9 w-52 text-xs"
            >
              <option value="recent">Recently added</option>
              <option value="price_asc">
                Price: Low to high (currency &amp; unit)
              </option>
              <option value="price_desc">
                Price: High to low (currency &amp; unit)
              </option>
              <option value="qty_desc">Quantity: High to low (unit)</option>
            </Select>
          ) : (
            <Select
              name="sort"
              value={draft.sort}
              onChange={(e) =>
                setField("sort", e.target.value as MarketplaceFilters["sort"])
              }
              aria-label="Sort buyer requirements"
              className="h-9 w-64 text-xs"
            >
              <option value="recent">Recently added</option>
              <option value="qty_desc" disabled={!draft.unit}>
                Demand quantity: High to low
                {!draft.unit ? " (select unit)" : ""}
              </option>
              <option value="qty_asc" disabled={!draft.unit}>
                Demand quantity: Low to high
                {!draft.unit ? " (select unit)" : ""}
              </option>
              <option
                value="price_desc"
                disabled={!draft.currency || !draft.unit}
              >
                Target price: High to low
                {!draft.currency || !draft.unit
                  ? " (select currency & unit)"
                  : ""}
              </option>
              <option
                value="price_asc"
                disabled={!draft.currency || !draft.unit}
              >
                Target price: Low to high
                {!draft.currency || !draft.unit
                  ? " (select currency & unit)"
                  : ""}
              </option>
            </Select>
          )}

          <Button type="submit" size="sm">
            Apply filters
          </Button>

          {hasAnyDraftValue ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
            >
              Clear
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
