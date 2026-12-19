import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  loginSchema,
  registerSchema,
  safeRedirectPath,
} from "../auth.ts";
import {
  businessOnboardingSchema,
  capabilityChoiceToFlags,
  flagsToCapabilityChoice,
  parseListInput,
  slugifyBusinessName,
} from "../business.ts";

describe("safeRedirectPath", () => {
  it("allows valid relative same-origin paths", () => {
    assert.equal(safeRedirectPath("/dashboard"), "/dashboard");
    assert.equal(safeRedirectPath("/settings/business?tab=private"), "/settings/business?tab=private");
    assert.equal(safeRedirectPath("/onboarding"), "/onboarding");
  });

  it("blocks open redirects and malformed inputs", () => {
    assert.equal(safeRedirectPath("https://evil.example"), "/dashboard");
    assert.equal(safeRedirectPath("//evil.example/path"), "/dashboard");
    assert.equal(safeRedirectPath("/\\evil.example"), "/dashboard");
    assert.equal(safeRedirectPath("javascript:alert(1)"), "/dashboard");
    assert.equal(safeRedirectPath("/foo\r\nbar"), "/dashboard");
    assert.equal(safeRedirectPath(null, "/login"), "/login");
  });
});

describe("auth validation", () => {
  it("does not trim passwords during login or registration", () => {
    const login = loginSchema.safeParse({
      email: "  user@example.com  ",
      password: "  Secret123  ",
    });
    assert.equal(login.success, true);
    if (login.success) {
      assert.equal(login.data.email, "user@example.com");
      assert.equal(login.data.password, "  Secret123  ");
    }
  });

  it("enforces matching password confirmation and complexity on register", () => {
    const mismatch = registerSchema.safeParse({
      fullName: "Alex Mercer",
      email: "alex@example.com",
      password: "Password1",
      confirmPassword: "Password2",
    });
    assert.equal(mismatch.success, false);

    const weak = registerSchema.safeParse({
      fullName: "Alex Mercer",
      email: "alex@example.com",
      password: "short",
      confirmPassword: "short",
    });
    assert.equal(weak.success, false);

    const valid = registerSchema.safeParse({
      fullName: "Alex Mercer",
      email: "alex@example.com",
      password: "Password1",
      confirmPassword: "Password1",
    });
    assert.equal(valid.success, true);
  });
});

describe("business validation helpers", () => {
  it("maps role choices to is_producer/is_buyer flags cleanly", () => {
    assert.deepEqual(capabilityChoiceToFlags("producer"), {
      is_producer: true,
      is_buyer: false,
    });
    assert.deepEqual(capabilityChoiceToFlags("buyer"), {
      is_producer: false,
      is_buyer: true,
    });
    assert.deepEqual(capabilityChoiceToFlags("both"), {
      is_producer: true,
      is_buyer: true,
    });
    assert.equal(flagsToCapabilityChoice(true, true), "both");
    assert.equal(flagsToCapabilityChoice(true, false), "producer");
    assert.equal(flagsToCapabilityChoice(false, true), "buyer");
  });

  it("generates database-valid slugs matching ^[a-z0-9]+(?:-[a-z0-9]+)*$", () => {
    const regex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
    const s1 = slugifyBusinessName("Northwood Joinery & Co. (USA)");
    assert.equal(regex.test(s1), true);
    assert.equal(s1, "northwood-joinery-co-usa");

    const s2 = slugifyBusinessName("   !!!   ");
    assert.equal(regex.test(s2), true);
  });

  it("parses and deduplicates comma/newline material lists", () => {
    assert.deepEqual(
      parseListInput("Oak lumber, birch plywood\noak lumber\n  Steel sheet  "),
      ["Oak lumber", "birch plywood", "Steel sheet"]
    );
  });

  it("validates complete onboarding payload and requires explicit public/private confirmation", () => {
    const base = {
      roleChoice: "both" as const,
      name: "Circular Works Test",
      industry: "Furniture & Wood Manufacturing",
      businessType: "Manufacturer",
      country: "India",
      publishProfile: true,
      confirmPublicListing: false,
    };
    const missingConfirm = businessOnboardingSchema.safeParse(base);
    assert.equal(missingConfirm.success, false);

    const missingCustomIndustry = businessOnboardingSchema.safeParse({
      ...base,
      industry: "Other",
      customIndustry: "",
      confirmPublicListing: true,
    });
    assert.equal(missingCustomIndustry.success, false);

    const valid = businessOnboardingSchema.safeParse({
      ...base,
      confirmPublicListing: true,
      websiteUrl: "https://example.invalid",
      contactEmail: "ops@example.invalid",
    });
    assert.equal(valid.success, true);
  });
});
