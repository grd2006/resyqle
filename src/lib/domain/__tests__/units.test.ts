import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  IncompatibleUnitError,
  areUnitsCompatible,
  checkQuantityEligibility,
  convertQuantity,
  getCompatibleUnits,
  getUnitDimension,
  isValidMeasurementUnit,
  normalizeToBaseUnit,
  normalizeUnitPrice,
} from "../units.ts";
import { calculateProcurementCost } from "../procurement.ts";

describe("measurement unit validation & dimensions", () => {
  it("validates supported canonical units and rejects unknown units", () => {
    for (const unit of ["g", "kg", "t", "ml", "l", "m3", "unit"]) {
      assert.equal(isValidMeasurementUnit(unit), true);
    }
    assert.equal(isValidMeasurementUnit("lb"), false);
    assert.equal(isValidMeasurementUnit("ton"), false);
    assert.equal(isValidMeasurementUnit(""), false);
  });

  it("maps units to the right measurement dimensions", () => {
    assert.equal(getUnitDimension("g"), "mass");
    assert.equal(getUnitDimension("kg"), "mass");
    assert.equal(getUnitDimension("t"), "mass");
    assert.equal(getUnitDimension("ml"), "volume");
    assert.equal(getUnitDimension("l"), "volume");
    assert.equal(getUnitDimension("m3"), "volume");
    assert.equal(getUnitDimension("unit"), "count");
  });

  it("detects compatible and incompatible unit pairs", () => {
    assert.equal(areUnitsCompatible("kg", "t"), true);
    assert.equal(areUnitsCompatible("g", "kg"), true);
    assert.equal(areUnitsCompatible("ml", "l"), true);
    assert.equal(areUnitsCompatible("l", "m3"), true);
    assert.equal(areUnitsCompatible("kg", "l"), false);
    assert.equal(areUnitsCompatible("unit", "kg"), false);
    assert.equal(areUnitsCompatible("m3", "t"), false);
  });
});

describe("convertQuantity & normalizeToBaseUnit", () => {
  it("converts mass units accurately including decimals", () => {
    assert.equal(convertQuantity(1, "t", "kg"), 1000);
    assert.equal(convertQuantity(1000, "g", "kg"), 1);
    assert.equal(convertQuantity(250, "g", "kg"), 0.25);
    assert.equal(convertQuantity(2.5, "t", "kg"), 2500);
    assert.equal(convertQuantity(500, "kg", "t"), 0.5);
  });

  it("converts volume units accurately including decimals", () => {
    assert.equal(convertQuantity(1000, "ml", "l"), 1);
    assert.equal(convertQuantity(1, "m3", "l"), 1000);
    assert.equal(convertQuantity(1.25, "m3", "l"), 1250);
    assert.equal(convertQuantity(250, "l", "m3"), 0.25);
  });

  it("handles identity conversion", () => {
    assert.equal(convertQuantity(42.125, "unit", "unit"), 42.125);
    assert.equal(convertQuantity(3.5, "kg", "kg"), 3.5);
  });

  it("normalizes to dimension base units", () => {
    assert.deepEqual(normalizeToBaseUnit(2, "t"), { quantity: 2000, unit: "kg" });
    assert.deepEqual(normalizeToBaseUnit(500, "ml"), { quantity: 0.5, unit: "l" });
    assert.deepEqual(normalizeToBaseUnit(12, "unit"), { quantity: 12, unit: "unit" });
  });

  it("throws IncompatibleUnitError across dimensions", () => {
    assert.throws(() => convertQuantity(10, "kg", "l"), IncompatibleUnitError);
    assert.throws(() => convertQuantity(5, "unit", "kg"), IncompatibleUnitError);
    assert.throws(() => convertQuantity(2, "m3", "t"), IncompatibleUnitError);
  });
});

describe("checkQuantityEligibility", () => {
  it("accepts required quantity equal to MOQ", () => {
    const result = checkQuantityEligibility({
      requiredQuantity: 100,
      requiredUnit: "kg",
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 500,
      listingUnit: "kg",
    });
    assert.equal(result.eligible, true);
    assert.equal(result.reason, "eligible");
  });

  it("rejects required quantity below MOQ", () => {
    const result = checkQuantityEligibility({
      requiredQuantity: 99.9999,
      requiredUnit: "kg",
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 500,
      listingUnit: "kg",
    });
    assert.equal(result.eligible, false);
    assert.equal(result.reason, "below_moq");
  });

  it("accepts required quantity equal to available stock", () => {
    const result = checkQuantityEligibility({
      requiredQuantity: 0.5,
      requiredUnit: "t",
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 500,
      listingUnit: "kg",
    });
    assert.equal(result.eligible, true);
    assert.equal(result.grossRequiredInListingUnit, 500);
  });

  it("rejects required quantity above unreserved stock", () => {
    const result = checkQuantityEligibility({
      requiredQuantity: 0.5001,
      requiredUnit: "t",
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 500,
      listingUnit: "kg",
    });
    assert.equal(result.eligible, false);
    assert.equal(result.reason, "exceeds_available_stock");
  });

  it("rejects incompatible units", () => {
    const result = checkQuantityEligibility({
      requiredQuantity: 100,
      requiredUnit: "l",
      minimumOrderQuantity: 10,
      unreservedAvailableQuantity: 500,
      listingUnit: "kg",
    });
    assert.equal(result.eligible, false);
    assert.equal(result.reason, "incompatible_units");
  });

  it("handles listing whose stock is below its own MOQ", () => {
    const result = checkQuantityEligibility({
      requiredQuantity: 100,
      requiredUnit: "kg",
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 50,
      listingUnit: "kg",
    });
    assert.equal(result.eligible, false);
    assert.equal(result.reason, "exceeds_available_stock");
  });

  it("applies eligibility checks to yield-adjusted gross purchase quantity", () => {
    // Usable target: 450 kg, yield: 0.8 => gross required = 562.5 kg > 500 kg stock
    const ineligible = checkQuantityEligibility({
      requiredQuantity: 450,
      requiredUnit: "kg",
      usableYieldFraction: 0.8,
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 500,
      listingUnit: "kg",
    });
    assert.equal(ineligible.eligible, false);
    assert.equal(ineligible.reason, "exceeds_available_stock");
    assert.equal(ineligible.grossRequiredInListingUnit, 562.5);

    // Usable target: 400 kg, yield: 0.8 => gross required = 500 kg === stock
    const eligible = checkQuantityEligibility({
      requiredQuantity: 400,
      requiredUnit: "kg",
      usableYieldFraction: 0.8,
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 500,
      listingUnit: "kg",
    });
    assert.equal(eligible.eligible, true);
    assert.equal(eligible.grossRequiredInListingUnit, 500);
  });
});

describe("calculateProcurementCost", () => {
  it("computes gross quantity, total cost, effective cost/usable unit, and savings", () => {
    const breakdown = calculateProcurementCost({
      requiredUsableQuantity: 800,
      requiredUnit: "kg",
      pricePerListingUnit: 120,
      listingUnit: "t",
      currency: "USD",
      transportationCostTotal: 60,
      processingCostTotal: 40,
      usableYieldFraction: 0.8,
      conventionalBaselineTotalCost: 400,
      minimumOrderQuantity: 0.5,
      unreservedAvailableQuantity: 2,
    });

    // gross = 800 / 0.8 = 1000 kg = 1 t
    assert.equal(breakdown.grossRequiredInRequiredUnit, 1000);
    assert.equal(breakdown.grossRequiredInListingUnit, 1);
    assert.equal(breakdown.materialPurchaseCost, 120);
    assert.equal(breakdown.totalProcurementCost, 220);
    assert.equal(breakdown.effectiveCostPerUsableUnit, 0.275);
    assert.equal(breakdown.estimatedSavings, 180);
    assert.equal(breakdown.quantityEligibility?.eligible, true);
  });

  it("returns null savings when no conventional baseline cost is provided", () => {
    const breakdown = calculateProcurementCost({
      requiredUsableQuantity: 100,
      requiredUnit: "kg",
      pricePerListingUnit: 1.5,
      listingUnit: "kg",
      currency: "USD",
      transportationCostTotal: 25,
      processingCostTotal: 10,
      usableYieldFraction: 1,
    });
    assert.equal(breakdown.totalProcurementCost, 185);
    assert.equal(breakdown.estimatedSavings, null);
    assert.equal(breakdown.quantityEligibility, null);
  });
});

describe("getCompatibleUnits & normalizeUnitPrice", () => {
  it("lists all units sharing the same measurement dimension", () => {
    assert.deepEqual(getCompatibleUnits("kg"), ["g", "kg", "t"]);
    assert.deepEqual(getCompatibleUnits("l"), ["ml", "l", "m3"]);
    assert.deepEqual(getCompatibleUnits("unit"), ["unit"]);
  });

  it("normalizes per-unit prices across compatible units accurately", () => {
    assert.equal(normalizeUnitPrice(500, "t", "kg"), 0.5);
    assert.equal(normalizeUnitPrice(0.29, "kg", "t"), 290);
    assert.equal(normalizeUnitPrice(1.5, "l", "m3"), 1500);
    assert.equal(normalizeUnitPrice(0, "kg", "t"), 0);
    assert.equal(normalizeUnitPrice(12.34, "kg", "kg"), 12.34);
  });

  it("rejects incompatible dimensions and negative or non-finite prices", () => {
    assert.throws(
      () => normalizeUnitPrice(10, "kg", "l"),
      IncompatibleUnitError
    );
    assert.throws(() => normalizeUnitPrice(-1, "kg", "kg"), RangeError);
    assert.throws(
      () => normalizeUnitPrice(Number.POSITIVE_INFINITY, "kg", "kg"),
      RangeError
    );
  });
});
