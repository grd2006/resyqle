/**
 * Shared deterministic measurement unit system for Resyqle.
 *
 * Rules:
 * - Single measurement unit per waste listing (available, reserved, MOQ, estimated generation).
 * - Never auto-convert across incompatible dimensions (mass <-> volume <-> count).
 * - Never assume material density.
 * - Future estimated waste generation is excluded from stock eligibility checks.
 */

export const MEASUREMENT_UNITS = [
  "g",
  "kg",
  "t",
  "ml",
  "l",
  "m3",
  "unit",
] as const;

export type MeasurementUnit = (typeof MEASUREMENT_UNITS)[number];

export const MEASUREMENT_DIMENSIONS = ["mass", "volume", "count"] as const;

export type MeasurementDimension = (typeof MEASUREMENT_DIMENSIONS)[number];

export interface UnitDefinition {
  readonly code: MeasurementUnit;
  readonly label: string;
  readonly shortLabel: string;
  readonly dimension: MeasurementDimension;
  /** Multiplier to convert 1 unit of this code to the dimension's canonical base unit (kg, l, unit). */
  readonly toBaseFactor: number;
  /** Canonical base unit for this dimension. */
  readonly baseUnit: MeasurementUnit;
}

export const UNIT_DEFINITIONS: Readonly<Record<MeasurementUnit, UnitDefinition>> =
  {
    g: {
      code: "g",
      label: "Gram",
      shortLabel: "g",
      dimension: "mass",
      toBaseFactor: 0.001,
      baseUnit: "kg",
    },
    kg: {
      code: "kg",
      label: "Kilogram",
      shortLabel: "kg",
      dimension: "mass",
      toBaseFactor: 1,
      baseUnit: "kg",
    },
    t: {
      code: "t",
      label: "Metric tonne",
      shortLabel: "t",
      dimension: "mass",
      toBaseFactor: 1000,
      baseUnit: "kg",
    },
    ml: {
      code: "ml",
      label: "Millilitre",
      shortLabel: "mL",
      dimension: "volume",
      toBaseFactor: 0.001,
      baseUnit: "l",
    },
    l: {
      code: "l",
      label: "Litre",
      shortLabel: "L",
      dimension: "volume",
      toBaseFactor: 1,
      baseUnit: "l",
    },
    m3: {
      code: "m3",
      label: "Cubic metre",
      shortLabel: "m³",
      dimension: "volume",
      toBaseFactor: 1000,
      baseUnit: "l",
    },
    unit: {
      code: "unit",
      label: "Piece / Unit",
      shortLabel: "unit",
      dimension: "count",
      toBaseFactor: 1,
      baseUnit: "unit",
    },
  };

/** Fixed decimal precision aligned with PostgreSQL numeric(18,4) columns. */
const QUANTITY_SCALE = 10_000;

export class IncompatibleUnitError extends Error {
  readonly fromUnit: MeasurementUnit;
  readonly toUnit: MeasurementUnit;

  constructor(fromUnit: MeasurementUnit, toUnit: MeasurementUnit) {
    super(
      `Incompatible measurement units: cannot convert ${fromUnit} (${UNIT_DEFINITIONS[fromUnit].dimension}) to ${toUnit} (${UNIT_DEFINITIONS[toUnit].dimension}).`
    );
    this.name = "IncompatibleUnitError";
    this.fromUnit = fromUnit;
    this.toUnit = toUnit;
  }
}

export function isValidMeasurementUnit(value: string): value is MeasurementUnit {
  return (MEASUREMENT_UNITS as readonly string[]).includes(value);
}

export function getUnitDimension(unit: MeasurementUnit): MeasurementDimension {
  return UNIT_DEFINITIONS[unit].dimension;
}

export function areUnitsCompatible(
  fromUnit: MeasurementUnit,
  toUnit: MeasurementUnit
): boolean {
  return getUnitDimension(fromUnit) === getUnitDimension(toUnit);
}

/**
 * Returns all canonical measurement units sharing the same dimension as `unit`.
 */
export function getCompatibleUnits(unit: MeasurementUnit): MeasurementUnit[] {
  const dimension = getUnitDimension(unit);
  return MEASUREMENT_UNITS.filter((u) => UNIT_DEFINITIONS[u].dimension === dimension);
}

/**
 * Normalizes a per-unit price quoted in `sourceUnit` into the equivalent
 * per-unit price expressed in `targetUnit` within the same dimension.
 *
 * Example: $500 / t expressed in kg = $500 * convertQuantity(1, "kg", "t") = $0.50 / kg.
 * Throws `IncompatibleUnitError` across incompatible dimensions.
 */
export function normalizeUnitPrice(
  pricePerUnit: number,
  sourceUnit: MeasurementUnit,
  targetUnit: MeasurementUnit
): number {
  if (!Number.isFinite(pricePerUnit) || pricePerUnit < 0) {
    throw new RangeError("Price per unit must be a finite non-negative number.");
  }
  const unitsOfSourcePerTarget = convertQuantity(1, targetUnit, sourceUnit);
  const raw = pricePerUnit * unitsOfSourcePerTarget;
  // Eliminate binary floating-point artifacts (e.g. 0.29 * 1000 = 289.99999999999994).
  return raw === 0 ? 0 : Number(raw.toPrecision(14));
}

export function ceilToQuantityPrecision(value: number): number {
  // Mitigate binary floating-point overshoot (e.g. 1.0000000000000002 -> 1)
  const scaled = value * QUANTITY_SCALE;
  return Math.ceil(scaled - 1e-9) / QUANTITY_SCALE;
}

export function roundToPrecision(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Converts a quantity between compatible units within the same measurement dimension.
 * Uses integer-ratio scaling through base units to minimize floating-point drift.
 * Throws `IncompatibleUnitError` when attempting mass <-> volume <-> count conversions.
 */
export function convertQuantity(
  quantity: number,
  fromUnit: MeasurementUnit,
  toUnit: MeasurementUnit
): number {
  if (!Number.isFinite(quantity)) {
    throw new RangeError("Quantity must be a finite number.");
  }

  const fromDef = UNIT_DEFINITIONS[fromUnit];
  const toDef = UNIT_DEFINITIONS[toUnit];

  if (fromDef.dimension !== toDef.dimension) {
    throw new IncompatibleUnitError(fromUnit, toUnit);
  }

  if (fromUnit === toUnit) {
    return quantity;
  }

  // Exact relative integer ratios relative to smallest unit in dimension
  // mass: g=1, kg=1000, t=1_000_000
  // volume: ml=1, l=1000, m3=1_000_000
  // count: unit=1
  const fromMicroFactor = Math.round(fromDef.toBaseFactor * 1000);
  const toMicroFactor = Math.round(toDef.toBaseFactor * 1000);

  return (quantity * fromMicroFactor) / toMicroFactor;
}

/**
 * Normalizes a quantity to the canonical base unit of its dimension (kg, l, or unit).
 */
export function normalizeToBaseUnit(
  quantity: number,
  unit: MeasurementUnit
): { quantity: number; unit: MeasurementUnit } {
  const baseUnit = UNIT_DEFINITIONS[unit].baseUnit;
  return {
    quantity: convertQuantity(quantity, unit, baseUnit),
    unit: baseUnit,
  };
}

export interface QuantityEligibilityInput {
  /** Required quantity (usable quantity when `usableYieldFraction` is provided). */
  requiredQuantity: number;
  requiredUnit: MeasurementUnit;
  /** Optional usable yield fraction in (0, 1]. When set, eligibility checks gross purchase quantity. */
  usableYieldFraction?: number;
  /** Listing minimum order quantity (in `listingUnit`). */
  minimumOrderQuantity: number;
  /** Currently unreserved on-hand stock (`available_quantity - reserved_quantity`). NEVER include estimated future generation. */
  unreservedAvailableQuantity: number;
  listingUnit: MeasurementUnit;
}

export type QuantityEligibilityReason =
  | "eligible"
  | "invalid_quantity"
  | "invalid_yield"
  | "invalid_moq"
  | "negative_stock"
  | "incompatible_units"
  | "below_moq"
  | "exceeds_available_stock";

export interface QuantityEligibilityResult {
  eligible: boolean;
  reason: QuantityEligibilityReason;
  listingUnit: MeasurementUnit;
  grossRequiredInRequiredUnit: number | null;
  grossRequiredInListingUnit: number | null;
}

/**
 * Deterministic MOQ and unreserved stock eligibility check.
 * Mirrors PostgreSQL `public.is_quantity_eligible` and `create_exchange_request`.
 */
export function checkQuantityEligibility(
  input: QuantityEligibilityInput
): QuantityEligibilityResult {
  const {
    requiredQuantity,
    requiredUnit,
    usableYieldFraction,
    minimumOrderQuantity,
    unreservedAvailableQuantity,
    listingUnit,
  } = input;

  if (!Number.isFinite(requiredQuantity) || requiredQuantity <= 0) {
    return {
      eligible: false,
      reason: "invalid_quantity",
      listingUnit,
      grossRequiredInRequiredUnit: null,
      grossRequiredInListingUnit: null,
    };
  }

  if (
    usableYieldFraction !== undefined &&
    (!Number.isFinite(usableYieldFraction) ||
      usableYieldFraction <= 0 ||
      usableYieldFraction > 1)
  ) {
    return {
      eligible: false,
      reason: "invalid_yield",
      listingUnit,
      grossRequiredInRequiredUnit: null,
      grossRequiredInListingUnit: null,
    };
  }

  if (!Number.isFinite(minimumOrderQuantity) || minimumOrderQuantity <= 0) {
    return {
      eligible: false,
      reason: "invalid_moq",
      listingUnit,
      grossRequiredInRequiredUnit: null,
      grossRequiredInListingUnit: null,
    };
  }

  if (
    !Number.isFinite(unreservedAvailableQuantity) ||
    unreservedAvailableQuantity < 0
  ) {
    return {
      eligible: false,
      reason: "negative_stock",
      listingUnit,
      grossRequiredInRequiredUnit: null,
      grossRequiredInListingUnit: null,
    };
  }

  if (!areUnitsCompatible(requiredUnit, listingUnit)) {
    return {
      eligible: false,
      reason: "incompatible_units",
      listingUnit,
      grossRequiredInRequiredUnit: null,
      grossRequiredInListingUnit: null,
    };
  }

  const grossRequiredInRequiredUnit =
    usableYieldFraction !== undefined
      ? ceilToQuantityPrecision(requiredQuantity / usableYieldFraction)
      : requiredQuantity;

  const grossRequiredInListingUnit = ceilToQuantityPrecision(
    convertQuantity(grossRequiredInRequiredUnit, requiredUnit, listingUnit)
  );

  if (grossRequiredInListingUnit < minimumOrderQuantity) {
    return {
      eligible: false,
      reason: "below_moq",
      listingUnit,
      grossRequiredInRequiredUnit,
      grossRequiredInListingUnit,
    };
  }

  if (grossRequiredInListingUnit > unreservedAvailableQuantity) {
    return {
      eligible: false,
      reason: "exceeds_available_stock",
      listingUnit,
      grossRequiredInRequiredUnit,
      grossRequiredInListingUnit,
    };
  }

  return {
    eligible: true,
    reason: "eligible",
    listingUnit,
    grossRequiredInRequiredUnit,
    grossRequiredInListingUnit,
  };
}
