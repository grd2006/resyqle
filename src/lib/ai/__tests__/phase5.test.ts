import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  materialSubstitutionInputSchema,
  materialSubstitutionOutputSchema,
  resourceDiscoveryInputSchema,
  resourceDiscoveryOutputSchema,
  wasteDiscoveryInputSchema,
  wasteDiscoveryOutputSchema,
} from "../schemas.ts";
import {
  EMBEDDING_DIMENSIONS,
  buildBuyerRequirementEmbeddingText,
  buildMaterialKnowledgeEmbeddingText,
  buildQueryEmbeddingText,
  buildWasteListingEmbeddingText,
  formatPgVectorLiteral,
  validateEmbeddingVector,
} from "../embeddings.ts";
import {
  classifyProviderErrorInput,
  redactSensitiveText,
} from "../error-utils.ts";
import { checkQuantityEligibility } from "../../domain/units.ts";

describe("embedding helpers & integrity checks", () => {
  it("builds deterministic document and query prefixes without taskType", () => {
    const doc = buildWasteListingEmbeddingText({
      title: "Pine Sawdust",
      materialName: "Untreated Pine Dust",
      materialCategory: "Wood & Biomass",
      description: "Dry sawdust from cutting and sanding.",
    });
    assert.ok(doc.startsWith("title: Pine Sawdust | text: "));
    assert.ok(doc.includes("Material: Untreated Pine Dust"));
    assert.ok(doc.includes("Category: Wood & Biomass"));

    const reqDoc = buildBuyerRequirementEmbeddingText({
      title: "Wood Fiber Demand",
      requestedMaterial: "Pine Sawdust",
      materialCategory: "Wood & Biomass",
      intendedApplication: "Acoustic panels",
      description: "Seeking untreated dry dust.",
      acceptableAlternatives: ["Rice husk", "Hemp hurd"],
    });
    assert.ok(reqDoc.startsWith("title: Wood Fiber Demand | text: "));
    assert.ok(reqDoc.includes("Acceptable alternatives: Rice husk, Hemp hurd"));

    const matDoc = buildMaterialKnowledgeEmbeddingText({
      canonicalName: "Pine Sawdust",
      category: "Wood & Biomass",
      aliases: ["wood dust"],
      description: "Fine wood particles.",
    });
    assert.ok(matDoc.startsWith("title: Pine Sawdust | text: "));

    const query = buildQueryEmbeddingText("untreated wood dust for panels");
    assert.equal(query, "task: search result | query: untreated wood dust for panels");
  });

  it("detects semantic input changes vs stock/price-only unchanged inputs", () => {
    const base = buildWasteListingEmbeddingText({
      title: "Steel Turnings",
      materialName: "Mild Steel",
      materialCategory: "Metals",
      description: "Dry clean steel turnings.",
    });
    const same = buildWasteListingEmbeddingText({
      title: "Steel Turnings",
      materialName: "Mild Steel",
      materialCategory: "Metals",
      description: "Dry clean steel turnings.",
    });
    const changed = buildWasteListingEmbeddingText({
      title: "Steel Turnings",
      materialName: "Mild Steel",
      materialCategory: "Metals",
      description: "Lightly oiled steel turnings with coolant residue.",
    });
    assert.equal(base, same);
    assert.notEqual(base, changed);
  });

  it("validates 768-dim finite nonzero vectors and rejects invalid ones", () => {
    const valid: number[] = Array.from({ length: EMBEDDING_DIMENSIONS }, (_, i) =>
      i === 0 ? 1 : 0
    );
    const ok = validateEmbeddingVector(valid);
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.norm, 1);
      assert.ok(formatPgVectorLiteral([0.1, 0.2]).startsWith("[0.1,0.2]"));
    }

    assert.equal(validateEmbeddingVector([1, 2, 3]).ok, false);

    const withNaN = [...valid];
    withNaN[10] = Number.NaN;
    assert.equal(validateEmbeddingVector(withNaN).ok, false);

    const withInf = [...valid];
    withInf[5] = Number.POSITIVE_INFINITY;
    assert.equal(validateEmbeddingVector(withInf).ok, false);

    const zeroVec = Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0);
    assert.equal(validateEmbeddingVector(zeroVec).ok, false);
  });
});

describe("Phase 5 AI input & output Zod schemas", () => {
  it("requires explicit AI notice confirmation for discovery and substitution inputs", () => {
    assert.equal(
      wasteDiscoveryInputSchema.safeParse({
        industry: "Furniture",
        businessType: "Manufacturer",
        businessActivity: "Manufactures solid pine tables and cabinets.",
        rawMaterials: "Pine lumber",
        processes: "Cutting and sanding",
        aiNoticeAccepted: false,
      }).success,
      false
    );
    assert.equal(
      wasteDiscoveryInputSchema.safeParse({
        industry: "Furniture",
        businessType: "Manufacturer",
        businessActivity: "Manufactures solid pine tables and cabinets.",
        rawMaterials: "Pine lumber",
        processes: "Cutting and sanding",
        aiNoticeAccepted: true,
      }).success,
      true
    );

    assert.equal(
      resourceDiscoveryInputSchema.safeParse({
        industry: "Packaging",
        intendedApplication: "Molded protective trays",
        functionalRequirements: "Shock absorption and dry stiffness",
        requiredQuantity: "500",
        unit: "",
        aiNoticeAccepted: true,
      }).success,
      false
    );

    assert.equal(
      materialSubstitutionInputSchema.safeParse({
        originalMaterial: "Virgin ABS",
        intendedApplication: "Electronics enclosure",
        functionalRequirements: "Rigid finish suitable for injection molding",
        targetPricePerUnit: "2.5",
        currency: "USD",
        unit: "",
        aiNoticeAccepted: true,
      }).success,
      false
    );
  });

  it("validates structured outputs and enforces bounded array lengths", () => {
    const sampleWaste = {
      materialName: "Untreated Pine Offcuts",
      suggestedCategory: "Wood & Biomass" as const,
      generatingProcess: "Cross-cutting solid pine boards",
      whyGenerated: "Board sizing leaves short end pieces.",
      hypotheticalCondition: "Dry, untreated solid wood blocks (verify).",
      potentialApplications: ["Biomass pellets"],
      potentialIndustries: ["Energy"],
      processingRequirements: ["Chipping before pelletizing"],
      contaminationAndSafetyNotes: ["Verify absence of glue or paint"],
      suggestedListingDescription:
        "Untreated pine offcuts from furniture cutting. Verify moisture and contamination before publishing.",
      verificationChecklist: ["Inspect for adhesives or coatings"],
    };

    assert.equal(
      wasteDiscoveryOutputSchema.safeParse({
        suggestions: [sampleWaste, sampleWaste, sampleWaste],
        disclaimer: "Advisory suggestions only; verify on site.",
      }).success,
      true
    );
    assert.equal(
      wasteDiscoveryOutputSchema.safeParse({
        suggestions: [sampleWaste], // below min 3
        disclaimer: "Advisory suggestions only; verify on site.",
      }).success,
      false
    );

    const sampleResource = {
      materialName: "Recovered Kraft Fiber",
      suggestedCategory: "Paper & Packaging" as const,
      functionalProperties: ["Fibrous cushioning"],
      applicationFit: "Suitable candidate for molded protective packaging trays.",
      typicalSourceIndustries: ["Packaging"],
      potentialWasteOrigins: ["Corrugated trimmings"],
      processingRequirements: ["Pulping and screening"],
      compatibilityLimitations: ["Lower moisture resistance without coating"],
      testingAndVerification: ["Drop and compression testing"],
      safetyConsiderations: ["Screen for ink or adhesive residue"],
    };
    assert.equal(
      resourceDiscoveryOutputSchema.safeParse({
        candidates: [sampleResource, sampleResource, sampleResource],
        disclaimer: "Advisory candidates only; verify suitability.",
      }).success,
      true
    );

    const sampleAlt = {
      alternativeMaterial: "Recycled Polypropylene",
      suggestedCategory: "Plastics & Polymers" as const,
      functionalSimilarities: ["Injection-moldable thermoplastic"],
      importantDifferences: ["Lower surface gloss than ABS"],
      suitableApplications: ["Internal non-structural housings"],
      unsuitableApplications: ["High-impact safety enclosures"],
      requiredProcessing: ["Re-drying and filtration"],
      tradeOffs: ["Color consistency may vary across batches"],
      testingRequirements: ["Impact and thermal deflection testing"],
      maySourceFromIndustrialWaste: true,
      wasteSourceNotes: "Often sourced from clean post-industrial sprues.",
    };
    assert.equal(
      materialSubstitutionOutputSchema.safeParse({
        alternatives: [sampleAlt, sampleAlt, sampleAlt],
        safetyCriticalNotice: "Perform qualified testing for safety-critical uses.",
        disclaimer: "Advisory alternatives only; test before production.",
      }).success,
      true
    );
  });
});

describe("Workflow D — strict deterministic matching eligibility matrix", () => {
  const listing = {
    listingUnit: "kg" as const,
    minimumOrderQuantity: 100,
    unreservedAvailableQuantity: 1000,
  };

  it("enforces exact MOQ, stock, compatible units, and dimension rejection", () => {
    const cases: Array<[number, "kg" | "t" | "l", boolean, string]> = [
      [50, "kg", false, "below_moq"],
      [100, "kg", true, "eligible"],
      [500, "kg", true, "eligible"],
      [1000, "kg", true, "eligible"],
      [1001, "kg", false, "exceeds_available_stock"],
      [0.5, "t", true, "eligible"],
      [1.5, "t", false, "exceeds_available_stock"],
      [500, "l", false, "incompatible_units"],
    ];

    for (const [qty, unit, expectedEligible, expectedReason] of cases) {
      const res = checkQuantityEligibility({
        requiredQuantity: qty,
        requiredUnit: unit,
        ...listing,
      });
      assert.equal(res.eligible, expectedEligible, `${qty} ${unit} eligible`);
      assert.equal(res.reason, expectedReason, `${qty} ${unit} reason`);
    }
  });
});

describe("Phase 5.1 — Gemini error classification & redaction", () => {
  it("distinguishes HTTP 400 API_KEY_INVALID from HTTP 400 schema/param INVALID_ARGUMENT", () => {
    const apiKeyErr = classifyProviderErrorInput({
      status: 400,
      model: "gemini-helium",
      operation: "waste_discovery",
      message: JSON.stringify({
        error: {
          code: 400,
          message: "API key not valid. Please pass a valid API key.",
          status: "INVALID_ARGUMENT",
          details: [
            {
              "@type": "type.googleapis.com/google.rpc.ErrorInfo",
              reason: "API_KEY_INVALID",
            },
          ],
        },
      }),
    });
    assert.equal(apiKeyErr.code, "auth");
    assert.equal(apiKeyErr.retryable, false);
    assert.equal(apiKeyErr.fallbackEligible, false);
    assert.equal(apiKeyErr.details.providerCode, 400);
    assert.equal(apiKeyErr.details.providerStatus, "INVALID_ARGUMENT");
    assert.equal(apiKeyErr.details.reason, "API_KEY_INVALID");
    assert.equal(apiKeyErr.details.model, "gemini-helium");
    assert.equal(apiKeyErr.details.operation, "waste_discovery");

    const badSchemaErr = classifyProviderErrorInput({
      status: 400,
      model: "gemini-helium",
      operation: "material_substitution",
      message: JSON.stringify({
        error: {
          code: 400,
          message: "Invalid JSON payload received. Unknown name thinkingBudget.",
          status: "INVALID_ARGUMENT",
        },
      }),
    });
    assert.equal(badSchemaErr.code, "bad_request");
    assert.notEqual(badSchemaErr.code, "auth");
    assert.equal(badSchemaErr.details.providerStatus, "INVALID_ARGUMENT");
    assert.equal(badSchemaErr.retryable, false);

    const preconditionErr = classifyProviderErrorInput({
      status: 400,
      message: JSON.stringify({
        error: {
          code: 400,
          message: "User location is not supported for the API use.",
          status: "FAILED_PRECONDITION",
        },
      }),
    });
    assert.equal(preconditionErr.code, "bad_request");
    assert.notEqual(preconditionErr.code, "auth");
  });

  it("classifies rate limits, daily quota, 404, 503, and timeout accurately", () => {
    assert.equal(
      classifyProviderErrorInput({
        status: 429,
        message: "GenerateContentInputTokensPerModelPerDay quota exceeded",
      }).code,
      "quota_exhausted"
    );
    const rpm = classifyProviderErrorInput({
      status: 429,
      message: "RESOURCE_EXHAUSTED: rate limit",
    });
    assert.equal(rpm.code, "rate_limited");
    assert.equal(rpm.retryable, true);
    assert.equal(rpm.fallbackEligible, true);

    const overload = classifyProviderErrorInput({
      status: 503,
      message: "UNAVAILABLE: high demand",
    });
    assert.equal(overload.code, "provider_error");
    assert.equal(overload.retryable, true);
    assert.equal(overload.fallbackEligible, true);

    const missing = classifyProviderErrorInput({
      status: 404,
      message: "Model not found",
    });
    assert.equal(missing.code, "model_unavailable");
    assert.equal(missing.fallbackEligible, true);

    const timeout = classifyProviderErrorInput({
      name: "AbortError",
      message: "The operation was aborted",
    });
    assert.equal(timeout.code, "timeout");
    assert.equal(timeout.fallbackEligible, true);
  });

  it("redacts API keys, query parameters, auth headers, and Bearer tokens", () => {
    const fakeKnown = "my-secret-value-12345";
    const raw = `Request failed https://example.com?key=abcDEF123456 x-goog-api-key: xyz987654321 Authorization: Bearer tok_live_abc123 AIzaSyFakeKeyValue12345678901234567 ${fakeKnown}`;
    const cleaned = redactSensitiveText(raw, [fakeKnown]);
    assert.equal(cleaned.includes(fakeKnown), false);
    assert.equal(cleaned.includes("abcDEF123456"), false);
    assert.equal(cleaned.includes("xyz987654321"), false);
    assert.equal(cleaned.includes("tok_live_abc123"), false);
    assert.equal(cleaned.includes("AIzaSyFakeKeyValue"), false);
  });
});
