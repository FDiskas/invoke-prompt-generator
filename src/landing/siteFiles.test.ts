import { describe, expect, test } from "bun:test";
import {
  landingHeadTags,
  llmsTxt,
  normalizeSiteUrl,
  robotsTxt,
  sitemapXml,
  structuredData,
} from "./siteFiles";

const SITE = "https://films.example.com/";

describe("normalizeSiteUrl", () => {
  test("is undefined for a missing value", () => {
    expect(normalizeSiteUrl(undefined)).toBeUndefined();
  });

  test("is undefined for a blank value", () => {
    expect(normalizeSiteUrl("  ")).toBeUndefined();
  });

  test("adds one trailing slash", () => {
    expect(normalizeSiteUrl("https://films.example.com/tools")).toBe(
      "https://films.example.com/tools/",
    );
  });

  test("keeps a single trailing slash", () => {
    expect(normalizeSiteUrl("https://films.example.com//")).toBe(SITE);
  });

  test("rejects a value that is not a URL", () => {
    expect(() => normalizeSiteUrl("films.example.com")).toThrow();
  });
});

describe("landingHeadTags", () => {
  test("has a canonical link with a site URL", () => {
    expect(landingHeadTags(SITE)).toContain(
      `<link rel="canonical" href="${SITE}">`,
    );
  });

  test("has a large social preview image with a site URL", () => {
    const tags = landingHeadTags(SITE);
    expect(tags).toContain(
      `<meta property="og:image" content="${SITE}og-image.png">`,
    );
    expect(tags).toContain(
      `<meta name="twitter:image" content="${SITE}og-image.png">`,
    );
    expect(tags).toContain('content="summary_large_image"');
  });

  test("has no social preview image without a site URL", () => {
    expect(landingHeadTags(undefined)).not.toContain("og:image");
  });

  test("has no canonical link without a site URL", () => {
    expect(landingHeadTags(undefined)).not.toContain("canonical");
  });

  test("keeps the JSON-LD inside its script element", () => {
    const jsonLd =
      landingHeadTags(SITE).split('<script type="application/ld+json">')[1] ??
      "";
    expect(jsonLd.indexOf("<")).toBe(jsonLd.indexOf("</script>"));
  });
});

describe("structuredData", () => {
  test("lists every how-to step with its position", () => {
    const graph = (
      structuredData(SITE) as {
        "@graph": { "@type": string; step?: { position: number }[] }[];
      }
    )["@graph"];
    const howTo = graph.find((node) => node["@type"] === "HowTo");
    expect(howTo?.step?.map((step) => step.position)).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
  });
});

describe("robotsTxt", () => {
  test("points to the sitemap with a site URL", () => {
    expect(robotsTxt(SITE)).toContain(`Sitemap: ${SITE}sitemap.xml`);
  });

  test("has no sitemap line without a site URL", () => {
    expect(robotsTxt(undefined)).not.toContain("Sitemap");
  });
});

describe("sitemapXml", () => {
  test("lists the landing page", () => {
    expect(sitemapXml(SITE)).toContain(`<loc>${SITE}</loc>`);
  });

  test("is not written without a site URL", () => {
    expect(sitemapXml(undefined)).toBeUndefined();
  });
});

describe("llmsTxt", () => {
  test("puts the site origin into the CORS sample", () => {
    expect(llmsTxt(SITE)).toContain("  - https://films.example.com\n");
  });

  test("links the app with an absolute URL", () => {
    expect(llmsTxt(SITE)).toContain(`(${SITE}app/)`);
  });

  test("describes both continuity modes", () => {
    const text = llmsTxt(SITE);
    expect([
      text.includes("### Frame chain (FL2VA, default)"),
      text.includes("### Reference (Ref2VA)"),
    ]).toEqual([true, true]);
  });
});
