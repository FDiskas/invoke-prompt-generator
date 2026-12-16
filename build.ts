import tailwind from "bun-plugin-tailwind";
import { cp, exists, rm } from "node:fs/promises";
import path from "node:path";
import { hashesMissingFromPolicy } from "@/landing/cspHashes";
import { OG_IMAGE_PATH, renderOgImage } from "@/landing/ogImage";
import { prerenderLanding } from "@/landing/prerender";
import {
  LLMS_TXT_PATH,
  llmsTxt,
  normalizeSiteUrl,
  robotsTxt,
  sitemapXml,
} from "@/landing/siteFiles";
import { writePwaFiles } from "@/pwa/buildPwa";
import { encodePng } from "@/pwa/png";

const outdir = path.join(process.cwd(), "dist");
const landingHtmlPath = path.join(outdir, "index.html");
/** nginx headers of the Docker image; its CSP must allow the landing page's inline scripts. */
const SECURITY_HEADERS_PATH = "nginx-security-headers.conf";
/** Files served as they are, such as the landing page demo videos; copied to the site root. */
const PUBLIC_DIR = "public";
/** Public URL of the site (see Dockerfile); enables the canonical link and sitemap.xml. */
const siteUrl = normalizeSiteUrl(process.env.SITE_URL);

await rm(outdir, { recursive: true, force: true });

const entrypoints = [...new Bun.Glob("src/**/*.html").scanSync()];

const result = await Bun.build({
  entrypoints,
  outdir,
  plugins: [tailwind],
  minify: true,
  splitting: true,
  target: "browser",
  sourcemap: "linked",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
});

if (await exists(PUBLIC_DIR)) {
  await cp(PUBLIC_DIR, outdir, {
    recursive: true,
    filter: (source) => !path.basename(source).startsWith("."),
  });
}

const landingShell = await Bun.file(landingHtmlPath).text();
const landingHtml = prerenderLanding(landingShell, siteUrl);
await Bun.write(landingHtmlPath, landingHtml);

const securityHeaders = await Bun.file(SECURITY_HEADERS_PATH).text();
const missingHashes = hashesMissingFromPolicy(landingHtml, securityHeaders);
if (missingHashes.length > 0) {
  throw new Error(
    `The Content-Security-Policy in ${SECURITY_HEADERS_PATH} blocks an inline script of dist/index.html. Add ${missingHashes.join(" ")} to its script-src.`,
  );
}

const siteFiles: Record<string, string | undefined> = {
  "robots.txt": robotsTxt(siteUrl),
  "sitemap.xml": sitemapXml(siteUrl),
  [LLMS_TXT_PATH]: llmsTxt(siteUrl),
};
const writtenSiteFiles: string[] = [];
for (const [name, content] of Object.entries(siteFiles)) {
  if (content !== undefined) {
    await Bun.write(path.join(outdir, name), content);
    writtenSiteFiles.push(name);
  }
}

await Bun.write(path.join(outdir, OG_IMAGE_PATH), encodePng(renderOgImage()));

const pwa = await writePwaFiles(outdir);

for (const output of result.outputs) {
  console.log(
    ` ${path.relative(process.cwd(), output.path)}  ${(output.size / 1024).toFixed(1)} KB`,
  );
}
console.log(
  ` Prerendered dist/index.html; wrote ${[...writtenSiteFiles, OG_IMAGE_PATH].join(", ")}`,
);
console.log(
  ` PWA: sw.js precaches ${pwa.precached} files, build ${pwa.buildId}`,
);
if (!siteUrl) {
  console.log(" SITE_URL is not set: no canonical link and no sitemap.xml");
}
