import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  calculateProcurementCost,
  findLowestCostEligibleId,
} from "../procurement.ts";
import { IncompatibleUnitError } from "../units.ts";
import {
  parseStrictDecimal,
  procurementCalculatorFormSchema,
} from "../../validation/procurement.ts";

describe("Phase 6 — True Procurement Cost Calculator", () => {
  it("matches the exact deterministic INR 500kg / 80% yield reference example", () => {
    const res = calculateProcurementCost({
      requiredUsableQuantity: 500,
      requiredUnit: "kg",
      pricePerListingUnit: 35,
      listingUnit: "kg",
      currency: "INR",
      transportationCostTotal: 2500,
      processingCostTotal: 3000,
      usableYieldFraction: 0.8,
      conventionalBenchmarkPricePerUsableUnit: 85,
    });

    assert.equal(res.grossRequiredInRequiredUnit, 625);
    assert.equal(res.grossRequiredInListingUnit, 625);
    assert.equal(res.estimatedProcessingLossInRequiredUnit, 125);
    assert.equal(res.materialPurchaseCost, 21875);
    assert.equal(res.totalProcurementCost, 27375);
    assert.equal(res.effectiveCostPerUsableUnit, 54.75);
    assert.equal(res.conventionalBaselineTotalCost, 42500);
    assert.equal(res.estimatedSavings, 15125);
    assert.equal(res.savingsPercentage, 35.59);
  });

  it("handles 100% yield, decimal quantities, and upward gross quantity rounding", () => {
    const fullYield = calculateProcurementCost({
      requiredUsableQuantity: 100.25,
      requiredUnit: "kg",
      pricePerListingUnit: 2,
      listingUnit: "kg",
      currency: "USD",
      transportationCostTotal: 10,
      processingCostTotal: 5,
      usableYieldFraction: 1,
    });
    assert.equal(fullYield.grossRequiredInRequiredUnit, 100.25);
    assert.equal(fullYield.estimatedProcessingLossInRequiredUnit, 0);
    assert.equal(fullYield.totalProcurementCost, 215.5);
    assert.equal(fullYield.estimatedSavings, null);
    assert.equal(fullYield.savingsPercentage, null);

    // 100 / 0.3 = 333.333333... -> rounded UP to 4 decimals = 333.3334
    const roundedUp = calculateProcurementCost({
      requiredUsableQuantity: 100,
      requiredUnit: "kg",
      pricePerListingUnit: 1,
      listingUnit: "kg",
      currency: "USD",
      transportationCostTotal: 0,
      processingCostTotal: 0,
      usableYieldFraction: 0.3,
    });
    assert.equal(roundedUp.grossRequiredInRequiredUnit, 333.3334);
    assert.equal(roundedUp.estimatedProcessingLossInRequiredUnit, 233.3334);
  });

  it("handles negative savings (additional cost) and zero conventional benchmark safely", () => {
    const expensive = calculateProcurementCost({
      requiredUsableQuantity: 100,
      requiredUnit: "kg",
      pricePerListingUnit: 10,
      listingUnit: "kg",
      currency: "USD",
      transportationCostTotal: 200,
      processingCostTotal: 100,
      usableYieldFraction: 1,
      conventionalBenchmarkPricePerUsableUnit: 8,
    });
    assert.equal(expensive.totalProcurementCost, 1300);
    assert.equal(expensive.conventionalBaselineTotalCost, 800);
    assert.equal(expensive.estimatedSavings, -500);
    assert.equal(expensive.savingsPercentage, -62.5);

    const zeroBench = calculateProcurementCost({
      requiredUsableQuantity: 100,
      requiredUnit: "kg",
      pricePerListingUnit: 2,
      listingUnit: "kg",
      currency: "USD",
      transportationCostTotal: 0,
      processingCostTotal: 0,
      usableYieldFraction: 1,
      conventionalBenchmarkPricePerUsableUnit: 0,
    });
    assert.equal(zeroBench.conventionalBaselineTotalCost, 0);
    assert.equal(zeroBench.estimatedSavings, -200);
    assert.equal(zeroBench.savingsPercentage, null);
  });

  it("normalizes compatible units (kg -> t) before multiplying by listing price and rejects incompatible dimensions", () => {
    const converted = calculateProcurementCost({
      requiredUsableQuantity: 500,
      requiredUnit: "kg",
      pricePerListingUnit: 1000, // per metric tonne
      listingUnit: "t",
      currency: "USD",
      transportationCostTotal: 100,
      processingCostTotal: 0,
      usableYieldFraction: 0.8, // gross 625 kg = 0.625 t
    });
    assert.equal(converted.grossRequiredInRequiredUnit, 625);
    assert.equal(converted.grossRequiredInListingUnit, 0.625);
    assert.equal(converted.materialPurchaseCost, 625);
    assert.equal(converted.totalProcurementCost, 725);
    assert.equal(converted.effectiveCostPerUsableUnit, 1.45);

    assert.throws(
      () =>
        calculateProcurementCost({
          requiredUsableQuantity: 500,
          requiredUnit: "kg",
          pricePerListingUnit: 10,
          listingUnit: "l",
          currency: "USD",
          transportationCostTotal: 0,
          processingCostTotal: 0,
          usableYieldFraction: 1,
        }),
      IncompatibleUnitError
    );
  });

  it("enforces MOQ & stock eligibility on gross quantity (usable <= stock < gross)", () => {
    // Usable 500 <= 600 stock, BUT at 80% yield gross = 625 > 600 -> ineligible!
    const shortStock = calculateProcurementCost({
      requiredUsableQuantity: 500,
      requiredUnit: "kg",
      pricePerListingUnit: 35,
      listingUnit: "kg",
      currency: "INR",
      transportationCostTotal: 0,
      processingCostTotal: 0,
      usableYieldFraction: 0.8,
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 600,
    });
    assert.equal(shortStock.quantityEligibility?.eligible, false);
    assert.equal(
      shortStock.quantityEligibility?.reason,
      "exceeds_available_stock"
    );

    // Exact MOQ boundary (gross = 100 == MOQ)
    const exactMoq = calculateProcurementCost({
      requiredUsableQuantity: 80,
      requiredUnit: "kg",
      pricePerListingUnit: 10,
      listingUnit: "kg",
      currency: "USD",
      transportationCostTotal: 0,
      processingCostTotal: 0,
      usableYieldFraction: 0.8,
      minimumOrderQuantity: 100,
      unreservedAvailableQuantity: 100,
    });
    assert.equal(exactMoq.grossRequiredInListingUnit, 100);
    assert.equal(exactMoq.quantityEligibility?.eligible, true);
  });
});

describe("Phase 6 — Calculator Validation & Comparison Selection", () => {
  it("rejects zero/negative quantity, invalid yield, negative costs, malformed numbers, and incompatible units", () => {
    const base = {
      requiredUsableQuantity: "500",
      requiredUnit: "kg" as const,
      pricePerUnit: "35",
      priceUnit: "kg" as const,
      currency: "INR" as const,
      yieldPercent: "80",
      transportationCost: "2500",
      processingCost: "3000",
      conventionalBenchmarkPrice: "85",
    };

    assert.equal(procurementCalculatorFormSchema.safeParse(base).success, true);
    assert.equal(
      procurementCalculatorFormSchema.safeParse({
        ...base,
        requiredUsableQuantity: "0",
      }).success,
      false
    );
    assert.equal(
      procurementCalculatorFormSchema.safeParse({
        ...base,
        yieldPercent: "0",
      }).success,
      false
    );
    assert.equal(
      procurementCalculatorFormSchema.safeParse({
        ...base,
        yieldPercent: "105",
      }).success,
      false
    );
    assert.equal(
      procurementCalculatorFormSchema.safeParse({
        ...base,
        pricePerUnit: "-5",
      }).success,
      false
    );
    assert.equal(
      procurementCalculatorFormSchema.safeParse({
        ...base,
        transportationCost: "-1",
      }).success,
      false
    );
    assert.equal(
      procurementCalculatorFormSchema.safeParse({
        ...base,
        requiredUnit: "kg",
        priceUnit: "l",
      }).success,
      false
    );
    assert.equal(parseStrictDecimal("NaN"), null);
    assert.equal(parseStrictDecimal("Infinity"), null);
    assert.equal(parseStrictDecimal("1e5"), null);
    assert.equal(parseStrictDecimal("12.12345"), null);
  });

  it("selects lowest cost ONLY among eligible, currency-compatible alternatives with complete cost", () => {
    const best = findLowestCostEligibleId(
      [
        {
          id: "ineligible-cheap",
          currency: "USD",
          totalProcurementCost: 100,
          eligibleForComparison: false,
        },
        {
          id: "wrong-currency-cheap",
          currency: "INR",
          totalProcurementCost: 50,
          eligibleForComparison: true,
        },
        {
          id: "missing-cost",
          currency: "USD",
          totalProcurementCost: null,
          eligibleForComparison: true,
        },
        {
          id: "eligible-higher",
          currency: "USD",
          totalProcurementCost: 850,
          eligibleForComparison: true,
        },
        {
          id: "eligible-lowest",
          currency: "USD",
          totalProcurementCost: 620,
          eligibleForComparison: true,
        },
      ],
      "USD"
    );
    assert.equal(best, "eligible-lowest");

    assert.equal(
      findLowestCostEligibleId(
        [
          {
            id: "only-ineligible",
            currency: "USD",
            totalProcurementCost: 100,
            eligibleForComparison: false,
          },
        ],
        "USD"
      ),
      null
    );
  });
});

describe("Phase 6.1 — valid HTML nesting inside paragraph-rendering UI components", () => {
  it("prevents block-level descendants inside AlertDescription, AlertTitle, and CardDescription", () => {
    const srcRoot = path.resolve(import.meta.dirname, "../../../");
    const blockTag =
      /<(p|div|ul|ol|h[1-6]|table|section|article|form|dl|blockquote)\b/i;
    const wrappers = ["AlertDescription", "AlertTitle", "CardDescription"];
    const violations: string[] = [];

    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.name.endsWith(".tsx")) {
          const text = fs.readFileSync(full, "utf8");
          for (const tag of wrappers) {
            const re = new RegExp(
              `<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`,
              "g"
            );
            let match: RegExpExecArray | null;
            while ((match = re.exec(text)) !== null) {
              if (blockTag.test(match[1])) {
                const line = text.slice(0, match.index).split(/\r?\n/).length;
                violations.push(`${path.relative(srcRoot, full)}:${line} (${tag})`);
              }
            }
          }
        }
      }
    }

    walk(srcRoot);
    assert.deepEqual(violations, []);
  });
});
