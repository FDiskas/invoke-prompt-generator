import tailwind from "bun-plugin-tailwind";
import { rm } from "node:fs/promises";
import path from "node:path";
import { prerenderLanding } from "@/landing/prerender";
import {
  LLMS_TXT_PATH,
  llmsTxt,
  normalizeSiteUrl,
  robotsTxt,
  sitemapXml,
} from "@/landing/siteFiles";

const outdir = path.join(process.cwd(), "dist");
const landingHtmlPath = path.join(outdir, "index.html");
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

const landingShell = await Bun.file(landingHtmlPath).text();
await Bun.write(landingHtmlPath, prerenderLanding(landingShell, siteUrl));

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

for (const output of result.outputs) {
  console.log(
    ` ${path.relative(process.cwd(), output.path)}  ${(output.size / 1024).toFixed(1)} KB`,
  );
}
console.log(
  ` Prerendered dist/index.html; wrote ${writtenSiteFiles.join(", ")}`,
);
if (!siteUrl) {
  console.log(" SITE_URL is not set: no canonical link and no sitemap.xml");
}
