import { describe, expect, it } from "vitest";
import { addStyleAttrToStaticCsp } from "./staticCspStyleAttr";

const meta = (policy: string) => `<head><meta http-equiv="content-security-policy" content="${policy}"><title>x</title></head>`;

describe("addStyleAttrToStaticCsp", () => {
  it("appends style-src-attr to the build-time CSP meta tag", () => {
    expect(addStyleAttrToStaticCsp(meta("default-src &#39;self&#39;; style-src &#39;sha256-abc&#39;;"))).toBe(
      meta("default-src &#39;self&#39;; style-src &#39;sha256-abc&#39;; style-src-attr &#39;unsafe-inline&#39;")
    );
  });

  it("leaves a policy that already has the directive alone", () => {
    const html = meta("default-src &#39;self&#39;; style-src-attr &#39;unsafe-inline&#39;");
    expect(addStyleAttrToStaticCsp(html)).toBe(html);
  });

  it("leaves pages without a CSP meta tag alone", () => {
    expect(addStyleAttrToStaticCsp("<head></head>")).toBe("<head></head>");
  });
});
