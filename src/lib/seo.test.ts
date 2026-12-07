import { describe, expect, it } from "vitest";
import {
  absoluteUrl,
  buildOrganizationSchema,
  buildWatchPageSchema,
  buildWebSiteSchema,
  getCanonicalHostRedirect,
  getTrailingSlashRedirect,
  resolveOrigin,
  SITE_URL,
  toJsonLd
} from "@/lib/seo";

const origin = "https://lugtolugfinder.com";

describe("resolveOrigin", () => {
  it("strips a trailing slash", () => {
    expect(resolveOrigin("https://example.com/")).toBe("https://example.com");
  });

  it("falls back to the production site url", () => {
    expect(resolveOrigin(undefined)).toBe(SITE_URL);
    expect(resolveOrigin(null)).toBe(SITE_URL);
  });

  it("accepts a URL instance", () => {
    expect(resolveOrigin(new URL("https://staging.example.com"))).toBe("https://staging.example.com");
  });
});

describe("absoluteUrl", () => {
  it("joins origin and path", () => {
    expect(absoluteUrl(origin, "/watches")).toBe("https://lugtolugfinder.com/watches");
    expect(absoluteUrl(origin, "watches")).toBe("https://lugtolugfinder.com/watches");
  });
});

describe("getCanonicalHostRedirect", () => {
  it("redirects the www alias to the apex while preserving the request target", () => {
    const redirect = getCanonicalHostRedirect(
      new URL("https://www.lugtolugfinder.com/watches/omega?q=speedmaster")
    );

    expect(redirect?.toString()).toBe("https://lugtolugfinder.com/watches/omega?q=speedmaster");
  });

  it("does not redirect the canonical or an unrelated host", () => {
    expect(getCanonicalHostRedirect(new URL("https://lugtolugfinder.com/watches"))).toBeNull();
    expect(getCanonicalHostRedirect(new URL("https://preview.example.com/watches"))).toBeNull();
  });
});

describe("getTrailingSlashRedirect", () => {
  it("drops the trailing slash and keeps the query", () => {
    expect(getTrailingSlashRedirect(new URL("https://lugtolugfinder.com/watches/?q=omega"))?.toString()).toBe(
      "https://lugtolugfinder.com/watches?q=omega"
    );
    expect(getTrailingSlashRedirect(new URL("https://lugtolugfinder.com/brands/oris///"))?.pathname).toBe("/brands/oris");
  });

  it("leaves the root and slash-free paths alone", () => {
    expect(getTrailingSlashRedirect(new URL("https://lugtolugfinder.com/"))).toBeNull();
    expect(getTrailingSlashRedirect(new URL("https://lugtolugfinder.com/watches"))).toBeNull();
  });
});

describe("buildWebSiteSchema", () => {
  it("wires the search action to the homepage query param", () => {
    const schema = buildWebSiteSchema(origin);
    expect(schema["@type"]).toBe("WebSite");
    const action = schema.potentialAction as { target: { urlTemplate: string } };
    expect(action.target.urlTemplate).toBe("https://lugtolugfinder.com/?q={search_term_string}");
  });
});

describe("buildOrganizationSchema", () => {
  it("points the logo at the favicon", () => {
    const schema = buildOrganizationSchema(origin);
    expect(schema.logo).toBe("https://lugtolugfinder.com/favicon.svg");
  });
});

describe("buildWatchPageSchema", () => {
  it("builds ItemPage schema with normalized origin, brand mention, and Thing mainEntity", () => {
    const schema = buildWatchPageSchema({
      title: "Nomos Club Campus 38 lug-to-lug, dimensions & wrist fit",
      watchName: "Nomos Club Campus 38",
      description: "Nomos Club Campus 38 dimensions: 48.9 mm lug-to-lug, 38.5 mm case.",
      url: "https://lugtolugfinder.com/watches/nomos/club-campus-38/735",
      origin: "https://lugtolugfinder.com/",
      brand: "Nomos",
      reference: "735"
    });

    expect(schema).toEqual({
      "@context": "https://schema.org",
      "@type": "ItemPage",
      name: "Nomos Club Campus 38 lug-to-lug, dimensions & wrist fit",
      description: "Nomos Club Campus 38 dimensions: 48.9 mm lug-to-lug, 38.5 mm case.",
      url: "https://lugtolugfinder.com/watches/nomos/club-campus-38/735",
      isPartOf: {
        "@type": "WebSite",
        name: "Lug to Lug Finder",
        url: "https://lugtolugfinder.com/"
      },
      mentions: {
        "@type": "Brand",
        name: "Nomos"
      },
      mainEntity: {
        "@type": "Thing",
        name: "Nomos Club Campus 38",
        description: "Nomos Club Campus 38 dimensions: 48.9 mm lug-to-lug, 38.5 mm case.",
        url: "https://lugtolugfinder.com/watches/nomos/club-campus-38/735",
        identifier: "735"
      }
    });

    const json = JSON.stringify(schema);
    expect(json).not.toContain('"Product"');
    expect(json).not.toContain('"ProductModel"');
    expect(schema).not.toHaveProperty("additionalProperty");
    expect(schema).not.toHaveProperty("model");
    expect(schema).not.toHaveProperty("offers");
    expect(schema).not.toHaveProperty("review");
    expect(schema).not.toHaveProperty("aggregateRating");
    expect(schema.mainEntity).not.toHaveProperty("additionalProperty");
    expect(schema.mainEntity).not.toHaveProperty("model");
  });

  it("omits brand mention and identifier when brand or reference is empty or null", () => {
    const schema = buildWatchPageSchema({
      title: "Example Watch lug-to-lug, dimensions & wrist fit",
      watchName: "Example Watch",
      description: "Example Watch dimensions.",
      url: "https://lugtolugfinder.com/watches/example/watch/ref",
      origin,
      brand: "   ",
      reference: null
    });

    expect(schema).not.toHaveProperty("mentions");
    expect(schema.mainEntity).not.toHaveProperty("identifier");
  });
});

describe("toJsonLd", () => {
  it("escapes characters that could terminate the script block", () => {
    const html = toJsonLd({ name: "Rolex </script><script>alert(1)</script>", note: "a & b > c" });

    expect(html).not.toContain("</script>");
    expect(html).not.toContain("<");
    expect(html).not.toContain(">");
    expect(html).not.toContain("&");
    expect(JSON.parse(html)).toEqual({ name: "Rolex </script><script>alert(1)</script>", note: "a & b > c" });
  });

  it("escapes line separators that break inline scripts", () => {
    const html = toJsonLd({ text: "line\u2028break\u2029end" });

    expect(html).toBe('{"text":"line\\u2028break\\u2029end"}');
    expect(JSON.parse(html)).toEqual({ text: "line\u2028break\u2029end" });
  });

  it("serializes undefined as null so the block stays valid JSON", () => {
    expect(toJsonLd(undefined)).toBe("null");
  });
});
