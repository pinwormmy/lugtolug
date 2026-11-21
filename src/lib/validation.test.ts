import { describe, expect, it } from "vitest";
import { parseSubmission } from "@/lib/validation";

describe("submission validation", () => {
  it("accepts a complete submission", () => {
    const result = parseSubmission({
      brand: "Rolex",
      model: "Explorer",
      reference: "124270",
      sourceUrl: "https://example.com/source",
      lugToLugMm: "43",
      caseMm: "36",
      thicknessMm: "11.5",
      lugWidthMm: "19"
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.reference).toBe("124270");
  });

  it("accepts only watch name and lug-to-lug", () => {
    const result = parseSubmission({
      model: "Explorer",
      lugToLugMm: "43"
    });

    expect(result.ok).toBe(true);
    expect(result.payload).toMatchObject({
      brand: "",
      model: "Explorer",
      reference: "",
      sourceUrl: "",
      lugToLugMm: 43,
      caseMm: null,
      thicknessMm: null,
      lugWidthMm: null
    });
  });

  it("accepts plain text source data", () => {
    const result = parseSubmission({
      model: "Explorer",
      sourceUrl: "Measured by owner from calipers",
      lugToLugMm: "43"
    });

    expect(result.ok).toBe(true);
    expect(result.payload?.sourceUrl).toBe("Measured by owner from calipers");
  });

  it("rejects a reported watch path that is not a site-relative watch page", () => {
    for (const reportedWatchPath of [
      "javascript:alert(document.cookie)",
      "https://evil.example/phish",
      "//evil.example/phish",
      "/admin/submissions",
      "/watches/rolex/explorer/124270/../../../admin",
      "/watches/rolex/explorer"
    ]) {
      const result = parseSubmission({
        submissionType: "correction",
        reportedWatchId: "12",
        reportedWatchPath,
        model: "Explorer",
        lugToLugMm: "43"
      });

      expect(result.ok, reportedWatchPath).toBe(false);
      expect(result.errors.reportedWatchPath).toBe("Enter a valid watch page path");
    }
  });

  it("accepts correction report metadata", () => {
    const result = parseSubmission({
      submissionType: "correction",
      reportedWatchId: "12",
      reportedWatchPath: "/watches/rolex/explorer/124270",
      model: "Explorer",
      lugToLugMm: "43",
      privateComment: "Correction report: Dimension is wrong"
    });

    expect(result.ok).toBe(true);
    expect(result.payload).toMatchObject({
      submissionType: "correction",
      reportedWatchId: 12,
      reportedWatchPath: "/watches/rolex/explorer/124270"
    });
  });

  it("accepts admin normalization metadata", () => {
    const result = parseSubmission({
      brand: "Omega",
      model: "Speedmaster Professional Moonwatch",
      canonicalModel: "Speedmaster Moonwatch Professional 42mm",
      modelGroup: "omega-speedmaster-moonwatch-professional-42mm",
      variant: "Hesalite bracelet",
      reference: "310.30.42.50.01.001",
      lugToLugMm: "47.5",
      caseMm: "42",
      thicknessMm: "13.2",
      lugWidthMm: "20"
    });

    expect(result.ok).toBe(true);
    expect(result.payload).toMatchObject({
      canonicalModel: "Speedmaster Moonwatch Professional 42mm",
      modelGroup: "omega-speedmaster-moonwatch-professional-42mm",
      variant: "Hesalite bracelet"
    });
  });

  it("rejects invalid required dimensions", () => {
    const result = parseSubmission({
      brand: "Rolex",
      model: "Explorer",
      reference: "124270",
      sourceUrl: "not-a-url",
      lugToLugMm: "-1",
      caseMm: "36",
      thicknessMm: "11.5",
      lugWidthMm: "19"
    });

    expect(result.ok).toBe(false);
    expect(result.errors.sourceUrl).toBeUndefined();
    expect(result.errors.lugToLugMm).toBeTruthy();
  });

  it("validates optional dimensions when provided", () => {
    const result = parseSubmission({
      model: "Explorer",
      lugToLugMm: "43",
      caseMm: "10"
    });

    expect(result.ok).toBe(false);
    expect(result.errors.caseMm).toContain("between");
  });

  it("rejects overly long text and implausible dimensions", () => {
    const result = parseSubmission({
      brand: "R".repeat(81),
      model: "Explorer",
      reference: "124270",
      sourceUrl: "https://example.com/source",
      lugToLugMm: "10",
      caseMm: "36",
      thicknessMm: "11.5",
      lugWidthMm: "19"
    });

    expect(result.ok).toBe(false);
    expect(result.errors.brand).toContain("characters or fewer");
    expect(result.errors.lugToLugMm).toContain("between");
  });

  it("accepts two-decimal measurements", () => {
    const result = parseSubmission({
      brand: "Certina",
      model: "DS-2",
      reference: "C024.407.18.041.00",
      lugToLugMm: "45.70",
      caseMm: "39",
      thicknessMm: "12.65",
      lugWidthMm: "19"
    });

    expect(result.ok).toBe(true);
    expect(result.payload).toMatchObject({
      lugToLugMm: 45.7,
      caseMm: 39,
      thicknessMm: 12.65,
      lugWidthMm: 19
    });
  });

  it("accepts mobile comma-decimal measurements", () => {
    const result = parseSubmission({
      brand: "Casio",
      model: "Duro",
      reference: "MDV106-1AV",
      lugToLugMm: "48,5",
      caseMm: "44,2",
      thicknessMm: "12,65",
      lugWidthMm: "22"
    });

    expect(result.ok).toBe(true);
    expect(result.payload).toMatchObject({
      lugToLugMm: 48.5,
      caseMm: 44.2,
      thicknessMm: 12.65,
      lugWidthMm: 22
    });
  });

  it("rejects malformed numeric measurement strings", () => {
    for (const badValue of ["48.5.1", "48,5,0", "1e2", "48mm"]) {
      const result = parseSubmission({
        model: "Explorer",
        lugToLugMm: badValue
      });

      expect(result.ok, badValue).toBe(false);
      expect(result.errors.lugToLugMm).toBe("Enter a positive number");
    }
  });

  it("rejects overly long normalization metadata", () => {
    const result = parseSubmission({
      model: "Explorer",
      canonicalModel: "X".repeat(121),
      modelGroup: "x".repeat(141),
      variant: "Y".repeat(121),
      lugToLugMm: "43"
    });

    expect(result.ok).toBe(false);
    expect(result.errors.canonicalModel).toContain("characters or fewer");
    expect(result.errors.modelGroup).toContain("characters or fewer");
    expect(result.errors.variant).toContain("characters or fewer");
  });
});
