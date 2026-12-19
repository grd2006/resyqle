import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buyerRequirementFormSchema,
  filterAndSortReverseMarketplaceItems,
  parseMarketplaceFilters,
  sanitizeSearchQuery,
  validateDemandFilters,
  wasteListingFormSchema,
  type FilterableReverseRequirement,
} from "../marketplace.ts";

describe("wasteListingFormSchema", () => {
  const validListing = {
    title: "Kiln-Dried Pine Sawdust",
    materialName: "Pine Sawdust",
    materialCategory: "Wood & Biomass",
    description:
      "Pine wood sawdust generated during furniture cutting and sanding. Dry and untreated.",
    unit: "kg" as const,
    availableQuantity: "500",
    minimumOrderQuantity: "50",
    estimatedGenerationQuantity: "",
    generationFrequency: "" as const,
    pricePerUnit: "0.25",
    currency: "USD",
    city: "Portland",
    stateRegion: "OR",
    country: "USA",
    status: "active" as const,
  };

  it("accepts a valid active listing", () => {
    const res = wasteListingFormSchema.safeParse(validListing);
    assert.equal(res.success, true);
  });

  it("allows zero price per unit", () => {
    const res = wasteListingFormSchema.safeParse({
      ...validListing,
      pricePerUnit: "0",
    });
    assert.equal(res.success, true);
  });

  it("rejects negative stock, zero MOQ, and excessive decimal precision", () => {
    assert.equal(
      wasteListingFormSchema.safeParse({
        ...validListing,
        availableQuantity: "-10",
      }).success,
      false
    );
    assert.equal(
      wasteListingFormSchema.safeParse({
        ...validListing,
        minimumOrderQuantity: "0",
      }).success,
      false
    );
    assert.equal(
      wasteListingFormSchema.safeParse({
        ...validListing,
        availableQuantity: "12.12345",
      }).success,
      false
    );
  });

  it("blocks publishing active listing when stock < MOQ, but allows draft", () => {
    const lowStock = {
      ...validListing,
      availableQuantity: "40",
      minimumOrderQuantity: "50",
    };
    assert.equal(
      wasteListingFormSchema.safeParse({ ...lowStock, status: "active" })
        .success,
      false
    );
    assert.equal(
      wasteListingFormSchema.safeParse({ ...lowStock, status: "draft" }).success,
      true
    );
  });

  it("requires generation frequency when estimated generation quantity is set", () => {
    assert.equal(
      wasteListingFormSchema.safeParse({
        ...validListing,
        estimatedGenerationQuantity: "200",
        generationFrequency: "",
      }).success,
      false
    );
    assert.equal(
      wasteListingFormSchema.safeParse({
        ...validListing,
        estimatedGenerationQuantity: "200",
        generationFrequency: "weekly",
      }).success,
      true
    );
  });
});

describe("buyerRequirementFormSchema", () => {
  it("validates a valid requirement and rejects non-positive required quantity", () => {
    const base = {
      title: "Wood Fiber for Acoustic Panels",
      requestedMaterial: "Untreated Wood Dust",
      materialCategory: "Wood & Biomass",
      intendedApplication: "Compressed acoustic panels",
      description:
        "Seeking dry, glue-free wood sawdust suitable for compressed panel pressing.",
      requiredQuantity: "250.5",
      unit: "kg" as const,
      targetPricePerUnit: "0.30",
      maxTotalBudget: "100",
      currency: "USD",
      acceptableAlternativesText: "Rice husk, hemp hurd",
      city: "Eugene",
      stateRegion: "OR",
      country: "USA",
      maxDistanceKm: "300",
      status: "active" as const,
    };
    assert.equal(buyerRequirementFormSchema.safeParse(base).success, true);
    assert.equal(
      buyerRequirementFormSchema.safeParse({ ...base, requiredQuantity: "0" })
        .success,
      false
    );
    assert.equal(
      buyerRequirementFormSchema.safeParse({ ...base, maxDistanceKm: "-5" })
        .success,
      false
    );
  });
});

describe("search sanitization & filter parsing", () => {
  it("strips PostgREST operator & LIKE wildcard characters safely", () => {
    assert.equal(sanitizeSearchQuery("oak%,(sawdust)*\\test"), "oak sawdust test");
  });

  it("parses valid URL marketplace params and safely defaults invalid ones", () => {
    const parsed = parseMarketplaceFilters(
      {
        view: "invalid",
        q: "  pine%dust ",
        unit: "t",
        qty: "2.5",
        currency: "usd",
        maxPrice: "120",
        sort: "price_asc",
        page: "-3",
      },
      "supply"
    );
    assert.equal(parsed.view, "supply");
    assert.equal(parsed.q, "pine dust");
    assert.equal(parsed.unit, "t");
    assert.equal(parsed.requiredQuantity, 2.5);
    assert.equal(parsed.currency, "USD");
    assert.equal(parsed.maxPrice, 120);
    assert.equal(parsed.sort, "price_asc");
    assert.equal(parsed.page, 1);
  });

  it("supports all 7 measurement units and flags qty without unit without assuming one", () => {
    for (const unit of ["g", "kg", "t", "ml", "l", "m3", "unit"]) {
      const parsed = parseMarketplaceFilters({ unit }, "supply");
      assert.equal(parsed.unit, unit);
    }

    const qtyWithoutUnit = parseMarketplaceFilters(
      { view: "supply", qty: "500", unit: "" },
      "supply"
    );
    assert.equal(qtyWithoutUnit.requiredQuantity, 500);
    assert.equal(qtyWithoutUnit.unit, "");

    const combined = parseMarketplaceFilters(
      {
        view: "supply",
        q: "copper",
        category: "Paper & Packaging",
        industry: "Metals",
        location: "Pune",
        unit: "kg",
        qty: "100",
        currency: "INR",
        maxPrice: "250",
        sort: "price_asc",
        page: "2",
      },
      "supply"
    );
    assert.equal(combined.q, "copper");
    assert.equal(combined.category, "Paper & Packaging");
    assert.equal(combined.industry, "Metals");
    assert.equal(combined.location, "Pune");
    assert.equal(combined.unit, "kg");
    assert.equal(combined.requiredQuantity, 100);
    assert.equal(combined.currency, "INR");
    assert.equal(combined.maxPrice, 250);
    assert.equal(combined.sort, "price_asc");
    assert.equal(combined.page, 2);
  });
});

describe("reverse marketplace (Buyer Demand) validation, filtering & sorting", () => {
  const sampleRequirements: FilterableReverseRequirement[] = [
    {
      id: "req-mass-kg-low",
      required_quantity: 500,
      unit: "kg",
      target_price_per_unit: 0.29,
      currency: "USD",
      created_at: "2026-12-10T10:00:00Z",
      business: { industry: "Construction" },
    },
    {
      id: "req-mass-t-mid",
      required_quantity: 2, // 2000 kg
      unit: "t",
      target_price_per_unit: 500, // 0.50 USD/kg
      currency: "USD",
      created_at: "2026-12-12T10:00:00Z",
      business: { industry: "Construction" },
    },
    {
      id: "req-mass-g-small",
      required_quantity: 100000, // 100 kg
      unit: "g",
      target_price_per_unit: null, // open / undisclosed target price (must be excluded by minPrice, sorted last on price sort)
      currency: "USD",
      created_at: "2026-12-15T10:00:00Z",
      business: { industry: "Packaging" },
    },
    {
      id: "req-mass-inr",
      required_quantity: 1000,
      unit: "kg",
      target_price_per_unit: 80,
      currency: "INR",
      created_at: "2026-12-14T10:00:00Z",
      business: { industry: "Construction" },
    },
    {
      id: "req-vol-l",
      required_quantity: 1000,
      unit: "l",
      target_price_per_unit: 1.2,
      currency: "USD",
      created_at: "2026-12-16T10:00:00Z",
      business: { industry: "Chemicals" },
    },
  ];

  it("validates demand quantity bounds, unit requirements, and min <= max", () => {
    assert.equal(
      validateDemandFilters({
        rawUnit: "",
        rawCurrency: "",
        rawMinQty: "100",
        rawMaxQty: "",
        rawMinPrice: "",
        rawSort: "recent",
      }).error !== null,
      true
    );
    assert.equal(
      validateDemandFilters({
        rawUnit: "",
        rawCurrency: "",
        rawMinQty: "",
        rawMaxQty: "500",
        rawMinPrice: "",
        rawSort: "recent",
      }).error !== null,
      true
    );
    assert.equal(
      validateDemandFilters({
        rawUnit: "kg",
        rawCurrency: "",
        rawMinQty: "600",
        rawMaxQty: "200",
        rawMinPrice: "",
        rawSort: "recent",
      }).error,
      "Minimum demand quantity cannot exceed maximum demand quantity."
    );
    for (const bad of ["-10", "0", "abc", "Infinity", "1e3", "1.12345"]) {
      assert.equal(
        validateDemandFilters({
          rawUnit: "kg",
          rawCurrency: "",
          rawMinQty: bad,
          rawMaxQty: "",
          rawMinPrice: "",
          rawSort: "recent",
        }).error !== null,
        true,
        `expected minQty=${bad} to be rejected`
      );
    }
    assert.equal(
      validateDemandFilters({
        rawUnit: "kg",
        rawCurrency: "",
        rawMinQty: "100",
        rawMaxQty: "100",
        rawMinPrice: "",
        rawSort: "recent",
      }).error,
      null
    );
  });

  it("requires both currency and unit for min target price and rejects invalid values", () => {
    assert.equal(
      validateDemandFilters({
        rawUnit: "kg",
        rawCurrency: "",
        rawMinQty: "",
        rawMaxQty: "",
        rawMinPrice: "0.5",
        rawSort: "recent",
      }).error !== null,
      true
    );
    assert.equal(
      validateDemandFilters({
        rawUnit: "",
        rawCurrency: "USD",
        rawMinQty: "",
        rawMaxQty: "",
        rawMinPrice: "0.5",
        rawSort: "recent",
      }).error !== null,
      true
    );
    assert.equal(
      validateDemandFilters({
        rawUnit: "kg",
        rawCurrency: "USD",
        rawMinQty: "",
        rawMaxQty: "",
        rawMinPrice: "-0.1",
        rawSort: "recent",
      }).error !== null,
      true
    );
    assert.equal(
      validateDemandFilters({
        rawUnit: "kg",
        rawCurrency: "USD",
        rawMinQty: "",
        rawMaxQty: "",
        rawMinPrice: "0",
        rawSort: "recent",
      }).error,
      null
    );
  });

  it("requires comparable unit/currency for numeric sorting and preserves invalid URL errors", () => {
    const missingUnitSort = parseMarketplaceFilters(
      { view: "demand", sort: "qty_desc" },
      "demand"
    );
    assert.equal(missingUnitSort.demandFilterError !== null, true);

    const missingCurrencySort = parseMarketplaceFilters(
      { view: "demand", unit: "kg", sort: "price_asc" },
      "demand"
    );
    assert.equal(missingCurrencySort.demandFilterError !== null, true);

    const badRawParam = parseMarketplaceFilters(
      { view: "demand", unit: "kg", minQty: "-5" },
      "demand"
    );
    assert.equal(badRawParam.rawMinQty, "-5");
    assert.equal(badRawParam.demandFilterError !== null, true);
  });

  it("filters by min only, max only, and combined quantity range with unit conversion", () => {
    const minOnly = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "kg", minQty: "500" },
        "demand"
      )
    );
    assert.deepEqual(
      minOnly.map((r) => r.id).sort(),
      ["req-mass-inr", "req-mass-kg-low", "req-mass-t-mid"]
    );

    const maxOnly = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "t", maxQty: "0.5" },
        "demand"
      )
    );
    assert.deepEqual(
      maxOnly.map((r) => r.id).sort(),
      ["req-mass-g-small", "req-mass-kg-low"]
    );

    const range = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "kg", minQty: "100", maxQty: "1500" },
        "demand"
      )
    );
    assert.deepEqual(
      range.map((r) => r.id).sort(),
      ["req-mass-g-small", "req-mass-inr", "req-mass-kg-low"]
    );
  });

  it("filters by min target price with normalized units, excluding nulls and other currencies", () => {
    const usdPerTon = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "t", currency: "USD", minPrice: "290" },
        "demand"
      )
    );
    // Exact boundary: $0.29/kg == $290/t, $500/t >= $290/t.
    // Excludes null target price, INR, and incompatible volume (l).
    assert.deepEqual(
      usdPerTon.map((r) => r.id).sort(),
      ["req-mass-kg-low", "req-mass-t-mid"]
    );

    const usdPerKgHigh = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "kg", currency: "USD", minPrice: "0.4" },
        "demand"
      )
    );
    assert.deepEqual(
      usdPerKgHigh.map((r) => r.id),
      ["req-mass-t-mid"]
    );
  });

  it("combines industry, quantity range, and min target price filters", () => {
    const combined = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        {
          view: "demand",
          industry: "Construction",
          unit: "kg",
          minQty: "600",
          maxQty: "3000",
          currency: "USD",
          minPrice: "0.3",
        },
        "demand"
      )
    );
    assert.deepEqual(
      combined.map((r) => r.id),
      ["req-mass-t-mid"]
    );
  });

  it("sorts accurately by recent, qty_desc, qty_asc, price_desc, and price_asc (null prices last)", () => {
    const recent = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters({ view: "demand", sort: "recent" }, "demand")
    );
    assert.deepEqual(recent.map((r) => r.id), [
      "req-vol-l",
      "req-mass-g-small",
      "req-mass-inr",
      "req-mass-t-mid",
      "req-mass-kg-low",
    ]);

    const qtyDesc = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "kg", sort: "qty_desc" },
        "demand"
      )
    );
    assert.deepEqual(qtyDesc.map((r) => r.id), [
      "req-mass-t-mid", // 2000 kg
      "req-mass-inr", // 1000 kg
      "req-mass-kg-low", // 500 kg
      "req-mass-g-small", // 100 kg
    ]);

    const qtyAsc = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "kg", sort: "qty_asc" },
        "demand"
      )
    );
    assert.deepEqual(qtyAsc.map((r) => r.id), [
      "req-mass-g-small",
      "req-mass-kg-low",
      "req-mass-inr",
      "req-mass-t-mid",
    ]);

    const priceDesc = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "kg", currency: "USD", sort: "price_desc" },
        "demand"
      )
    );
    assert.deepEqual(priceDesc.map((r) => r.id), [
      "req-mass-t-mid", // $0.50/kg
      "req-mass-kg-low", // $0.29/kg
      "req-mass-g-small", // null target price sorted last
    ]);

    const priceAsc = filterAndSortReverseMarketplaceItems(
      sampleRequirements,
      parseMarketplaceFilters(
        { view: "demand", unit: "kg", currency: "USD", sort: "price_asc" },
        "demand"
      )
    );
    assert.deepEqual(priceAsc.map((r) => r.id), [
      "req-mass-kg-low", // $0.29/kg
      "req-mass-t-mid", // $0.50/kg
      "req-mass-g-small", // null target price sorted last
    ]);
  });

  it("supports clean URL clear/reset round-trip", () => {
    const cleared = parseMarketplaceFilters({ view: "demand" }, "demand");
    assert.equal(cleared.unit, "");
    assert.equal(cleared.currency, "");
    assert.equal(cleared.minRequiredQuantity, null);
    assert.equal(cleared.maxRequiredQuantity, null);
    assert.equal(cleared.minTargetPrice, null);
    assert.equal(cleared.sort, "recent");
    assert.equal(cleared.demandFilterError, null);
  });
});
