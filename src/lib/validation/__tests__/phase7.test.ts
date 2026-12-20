import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  convertBenchmarkPriceToListingUnit,
  createExchangeRequestSchema,
  getAvailableExchangeActions,
  groupImpactQuantitiesByDimension,
  groupImpactValuesByCurrency,
  mapExchangeRpcError,
  updateBuyerBenchmarkSchema,
} from "../exchanges.ts";
import { calculateProcurementCost } from "../../domain/procurement.ts";
import {
  ceilToQuantityPrecision,
  convertQuantity,
} from "../../domain/units.ts";

describe("Phase 7 — exchange validation & RPC parity", () => {
  const validPayload = {
    listingId: "11111111-1111-4111-8111-111111111111",
    requirementId: "",
    expectedPricePerUnit: 35,
    expectedCurrency: "INR",
    requestedQuantity: "500",
    requestedUnit: "kg" as const,
    yieldPercent: "80",
    isUsableQuantity: true,
    estimatedTransportCost: "2500",
    estimatedProcessingCost: "3000",
    conventionalBaselinePricePerUsableListingUnit: "85",
    message: "Pickup available next week.",
  };

  it("validates exchange request and rejects invalid quantities, yields, and negative costs", () => {
    assert.equal(createExchangeRequestSchema.safeParse(validPayload).success, true);
    assert.equal(
      createExchangeRequestSchema.safeParse({ ...validPayload, requestedQuantity: "0" }).success,
      false
    );
    assert.equal(
      createExchangeRequestSchema.safeParse({ ...validPayload, yieldPercent: "0" }).success,
      false
    );
    assert.equal(
      createExchangeRequestSchema.safeParse({ ...validPayload, yieldPercent: "101" }).success,
      false
    );
    assert.equal(
      createExchangeRequestSchema.safeParse({ ...validPayload, estimatedTransportCost: "-10" }).success,
      false
    );
    assert.equal(
      updateBuyerBenchmarkSchema.safeParse({
        exchangeRequestId: validPayload.listingId,
        conventionalBaselinePricePerUnit: "85",
        actualTransportCost: "2400",
        actualProcessingCost: "2800",
      }).success,
      true
    );
    assert.equal(
      updateBuyerBenchmarkSchema.safeParse({
        exchangeRequestId: validPayload.listingId,
        actualProcessingCost: "-1",
      }).success,
      false
    );
  });

  it("matches PostgreSQL create_exchange_request cross-unit ceil4 rounding exactly", () => {
    // Replicate SQL:
    //   v_gross := ceil((usable / yield) * 10000) / 10000
    //   v_agreed := ceil(convert_quantity(v_gross, req_unit, listing_unit) * 10000) / 10000
    const usable = 100.1234;
    const yieldFraction = 0.7;
    const sqlGross = ceilToQuantityPrecision(usable / yieldFraction);
    const sqlAgreedInTonnes = ceilToQuantityPrecision(
      convertQuantity(sqlGross, "kg", "t")
    );

    const calc = calculateProcurementCost({
      requiredUsableQuantity: usable,
      requiredUnit: "kg",
      pricePerListingUnit: 5000,
      listingUnit: "t",
      currency: "INR",
      transportationCostTotal: 1000,
      processingCostTotal: 500,
      usableYieldFraction: yieldFraction,
    });

    assert.equal(calc.grossRequiredInRequiredUnit, sqlGross);
    assert.equal(calc.grossRequiredInListingUnit, sqlAgreedInTonnes);

    // Benchmark price conversion kg -> t
    assert.equal(convertBenchmarkPriceToListingUnit(0.5, "kg", "t"), 500);
    assert.equal(convertBenchmarkPriceToListingUnit(500, "t", "kg"), 0.5);
  });
});

describe("Phase 7 — role-aware status transition matrix & safe error mapping", () => {
  it("enforces exact RPC actor permissions across all 5 statuses", () => {
    // Pending
    assert.deepEqual(
      getAvailableExchangeActions({
        status: "pending",
        isProducerParticipant: true,
        isBuyerParticipant: false,
      }),
      {
        canAccept: true,
        canReject: true,
        canCancel: true,
        canComplete: false,
        canEditBuyerBenchmark: false,
      }
    );
    assert.deepEqual(
      getAvailableExchangeActions({
        status: "pending",
        isProducerParticipant: false,
        isBuyerParticipant: true,
      }),
      {
        canAccept: false,
        canReject: false,
        canCancel: true,
        canComplete: false,
        canEditBuyerBenchmark: true,
      }
    );

    // Accepted
    assert.deepEqual(
      getAvailableExchangeActions({
        status: "accepted",
        isProducerParticipant: true,
        isBuyerParticipant: false,
      }),
      {
        canAccept: false,
        canReject: false,
        canCancel: true,
        canComplete: true,
        canEditBuyerBenchmark: false,
      }
    );
    assert.deepEqual(
      getAvailableExchangeActions({
        status: "accepted",
        isProducerParticipant: false,
        isBuyerParticipant: true,
      }),
      {
        canAccept: false,
        canReject: false,
        canCancel: true,
        canComplete: false,
        canEditBuyerBenchmark: true,
      }
    );

    // Terminal statuses (completed / rejected / cancelled)
    for (const s of ["completed", "rejected", "cancelled"] as const) {
      const a = getAvailableExchangeActions({
        status: s,
        isProducerParticipant: true,
        isBuyerParticipant: false,
      });
      assert.equal(a.canAccept, false);
      assert.equal(a.canReject, false);
      assert.equal(a.canCancel, false);
      assert.equal(a.canComplete, false);
    }
  });

  it("maps PostgreSQL errors to safe user-facing messages without exposing SQL internals", () => {
    assert.match(
      mapExchangeRpcError({
        code: "22023",
        message: "A business cannot submit an exchange request against its own listing",
      }),
      /own business listing/i
    );
    assert.match(
      mapExchangeRpcError({
        code: "22023",
        message: "Insufficient unreserved stock or MOQ violation",
      }),
      /MOQ and currently unreserved stock/i
    );
    assert.match(
      mapExchangeRpcError({ code: "42501", message: "Only producer business members..." }),
      /permission/i
    );
    const unknown = mapExchangeRpcError({
      code: "XX000",
      message: "SELECT secret FROM pg_shadow",
    });
    assert.equal(unknown.includes("pg_shadow"), false);
  });
});

describe("Phase 7 — dimension-safe, currency-safe, completed-only impact aggregation", () => {
  it("groups quantities strictly by compatible dimension and never mixes kg + l + unit", () => {
    const grouped = groupImpactQuantitiesByDimension([
      { unit: "kg", total_quantity_exchanged: 500, completed_exchange_count: 1 },
      { unit: "t", total_quantity_exchanged: 1.5, completed_exchange_count: 1 },
      { unit: "l", total_quantity_exchanged: 200, completed_exchange_count: 1 },
      { unit: "unit", total_quantity_exchanged: 10, completed_exchange_count: 1 },
    ]);
    assert.deepEqual(grouped, [
      { dimension: "count", baseUnit: "unit", totalInBaseUnit: 10, exchangeCount: 1 },
      { dimension: "mass", baseUnit: "kg", totalInBaseUnit: 2000, exchangeCount: 2 },
      { dimension: "volume", baseUnit: "l", totalInBaseUnit: 200, exchangeCount: 1 },
    ]);
  });

  it("separates currencies, preserves null missing benchmarks, and handles negative savings", () => {
    const values = groupImpactValuesByCurrency([
      {
        business_id: "b1",
        role: "buyer",
        unit: "kg",
        currency: "INR",
        completed_exchange_count: 1,
        total_quantity_exchanged: 500,
        total_material_value: 17500,
        total_estimated_buyer_savings: -1200, // negative savings = additional cost!
      },
      {
        business_id: "b1",
        role: "buyer",
        unit: "kg",
        currency: "USD",
        completed_exchange_count: 1,
        total_quantity_exchanged: 100,
        total_material_value: 300,
        total_estimated_buyer_savings: null, // missing benchmark stays null, NOT 0!
      },
    ]);
    assert.equal(values.length, 2);
    assert.equal(values[0].currency, "INR");
    assert.equal(values[0].totalEstimatedBuyerSavings, -1200);
    assert.equal(values[1].currency, "USD");
    assert.equal(values[1].totalEstimatedBuyerSavings, null);
  });
});
