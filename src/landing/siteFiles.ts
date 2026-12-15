import { translate as t } from "@/i18n/translate";
import { OG_IMAGE_HEIGHT, OG_IMAGE_PATH, OG_IMAGE_WIDTH } from "./ogImage";
import {
  continuityModes,
  APP_PATH,
  DEFAULT_INVOKE_URL,
  faqEntries,
  invokeCorsYaml,
  ORIGIN_PLACEHOLDER,
  PRODUCT_NAME,
  privacyPoints,
  usageSteps,
} from "./content";

export const LLMS_TXT_PATH = "llms.txt";
const SITEMAP_PATH = "sitemap.xml";

/** The public base URL of the site with a trailing slash, or undefined when the build does not know it. */
export type SiteUrl = string | undefined;

export function normalizeSiteUrl(raw: string | undefined): SiteUrl {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return undefined;
  }
  return new URL(trimmed).href.replace(/\/*$/, "/");
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/** JSON-LD must not contain "</script>"; escaping "<" keeps it inside its script element. */
function jsonLdScript(data: object): string {
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

export function structuredData(siteUrl: SiteUrl): object {
  const url = siteUrl ? { url: siteUrl } : {};
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: PRODUCT_NAME,
        ...url,
        description: t.landingMetaDescription,
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Any (web browser)",
        browserRequirements: "Requires JavaScript and IndexedDB",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
      },
      {
        "@type": "HowTo",
        name: t.landingHowTitle,
        step: usageSteps().map((step, index) => ({
          "@type": "HowToStep",
          position: index + 1,
          name: step.title,
          text: step.body,
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: faqEntries().map((entry) => ({
          "@type": "Question",
          name: entry.question,
          acceptedAnswer: { "@type": "Answer", text: entry.answer },
        })),
      },
    ],
  };
}

/** The landing page <title> plus the tags for search engines, social previews and AI crawlers. */
export function landingHeadTags(siteUrl: SiteUrl): string {
  const title = escapeHtml(t.landingMetaTitle);
  const description = escapeHtml(t.landingMetaDescription);
  const urlTags = siteUrl
    ? [
        `<link rel="canonical" href="${escapeHtml(siteUrl)}">`,
        `<meta property="og:url" content="${escapeHtml(siteUrl)}">`,
        `<meta property="og:image" content="${escapeHtml(siteUrl)}${OG_IMAGE_PATH}">`,
        `<meta property="og:image:width" content="${OG_IMAGE_WIDTH}">`,
        `<meta property="og:image:height" content="${OG_IMAGE_HEIGHT}">`,
        `<meta property="og:image:alt" content="${title}">`,
        `<meta name="twitter:image" content="${escapeHtml(siteUrl)}${OG_IMAGE_PATH}">`,
      ]
    : [];
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    '<meta name="robots" content="index, follow">',
    ...urlTags,
    '<meta property="og:type" content="website">',
    `<meta property="og:site_name" content="${PRODUCT_NAME}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<link rel="alternate" type="text/markdown" href="${LLMS_TXT_PATH}" title="${PRODUCT_NAME} for LLMs">`,
    jsonLdScript(structuredData(siteUrl)),
  ].join("\n    ");
}

export function robotsTxt(siteUrl: SiteUrl): string {
  const lines = ["User-agent: *", "Allow: /"];
  if (siteUrl) {
    lines.push("", `Sitemap: ${siteUrl}${SITEMAP_PATH}`);
  }
  return `${lines.join("\n")}\n`;
}

/** The sitemap needs absolute URLs, so there is none without a site URL. */
export function sitemapXml(siteUrl: SiteUrl): string | undefined {
  if (!siteUrl) {
    return undefined;
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    `  <url><loc>${escapeHtml(siteUrl)}</loc></url>`,
    "</urlset>",
    "",
  ].join("\n");
}

/** The llms.txt summary (https://llmstxt.org) built from the landing page text. */
export function llmsTxt(siteUrl: SiteUrl): string {
  const base = siteUrl ?? "";
  const numbered = usageSteps().map(
    (step, index) => `${index + 1}. **${step.title}.** ${step.body}`,
  );
  const modes = continuityModes().flatMap((mode) => [
    `### ${mode.title}`,
    "",
    mode.summary,
    "",
    ...mode.strengths.map(
      (strength) => `- ${t.landingModesStrengths}: ${strength}`,
    ),
    ...mode.limits.map((limit) => `- ${t.landingModesLimits}: ${limit}`),
    `- ${t.landingModesBestFor}: ${mode.bestFor}`,
    "",
  ]);
  const bullets = privacyPoints().map(
    (point) => `- **${point.title}.** ${point.body}`,
  );
  const faq = faqEntries().flatMap((entry) => [
    `### ${entry.question}`,
    "",
    entry.answer,
    "",
  ]);
  return [
    `# ${PRODUCT_NAME}`,
    "",
    `> ${t.landingMetaDescription}`,
    "",
    `- [Open the app](${base}${APP_PATH}): the editor, runs fully in the browser.`,
    "",
    `## ${t.landingHowTitle}`,
    "",
    ...numbered,
    "",
    `## ${t.landingModesTitle}`,
    "",
    t.landingModesLead,
    "",
    ...modes,
    `## ${t.landingInvokeTitle}`,
    "",
    t.landingInvokeLead,
    "",
    `1. ${t.landingInvokeStepYaml}`,
    "",
    "```yaml",
    invokeCorsYaml(siteUrl ? new URL(siteUrl).origin : ORIGIN_PLACEHOLDER),
    "```",
    "",
    `   ${t.landingInvokeOriginNote}`,
    `2. ${t.landingInvokeStepRestart}`,
    `3. ${t.landingInvokeStepSettings}`,
    "",
    `${t.landingInvokeLocalNetwork} The default Invoke URL is ${DEFAULT_INVOKE_URL}.`,
    "",
    `## ${t.landingPrivacyTitle}`,
    "",
    t.landingPrivacyLead,
    "",
    ...bullets,
    "",
    `## ${t.landingFaqTitle}`,
    "",
    ...faq,
  ].join("\n");
}
