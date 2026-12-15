import path from "node:path";
import { renderAppIcon } from "./appIcon";
import {
  ICON_FILES,
  MANIFEST_PATH,
  pwaHeadTags,
  SERVICE_WORKER_PATH,
  webManifest,
} from "./manifest";
import { encodePng } from "./png";
import { isPrecacheable } from "./swRouting";

const SERVICE_WORKER_ENTRY = path.join(import.meta.dir, "sw.ts");
const BUILD_ID_LENGTH = 16;

/** Each HTML page of the build and the way back from it to the site root. */
const PAGES = [
  { file: "index.html", pathToRoot: "./" },
  { file: "app/index.html", pathToRoot: "../" },
] as const;

async function writeIconsAndManifest(outdir: string): Promise<void> {
  for (const icon of ICON_FILES) {
    await Bun.write(
      path.join(outdir, icon.path),
      encodePng(renderAppIcon(icon)),
    );
  }
  await Bun.write(
    path.join(outdir, MANIFEST_PATH),
    `${JSON.stringify(webManifest(), null, 2)}\n`,
  );
}

async function linkPagesToManifest(outdir: string): Promise<void> {
  for (const page of PAGES) {
    const file = path.join(outdir, page.file);
    const html = await Bun.file(file).text();
    if (!html.includes("</head>")) {
      throw new Error(`${page.file} has no </head> for the manifest link`);
    }
    await Bun.write(
      file,
      html.replace(
        "</head>",
        () => `  ${pwaHeadTags(page.pathToRoot)}\n  </head>`,
      ),
    );
  }
}

async function precacheList(outdir: string): Promise<string[]> {
  const files = await Array.fromAsync(
    new Bun.Glob("**/*").scan({ cwd: outdir }),
  );
  return files
    .map((file) => file.split(path.sep).join("/"))
    .filter(isPrecacheable)
    .sort();
}

/** Changes whenever any precached file changes, so every deployment gets a new cache. */
async function buildIdOf(
  outdir: string,
  paths: readonly string[],
): Promise<string> {
  const hasher = new Bun.CryptoHasher("sha256");
  for (const file of paths) {
    hasher.update(file);
    hasher.update(await Bun.file(path.join(outdir, file)).arrayBuffer());
  }
  return hasher.digest("hex").slice(0, BUILD_ID_LENGTH);
}

async function buildServiceWorker(
  outdir: string,
  paths: readonly string[],
  buildId: string,
): Promise<void> {
  const result = await Bun.build({
    entrypoints: [SERVICE_WORKER_ENTRY],
    outdir,
    naming: SERVICE_WORKER_PATH,
    target: "browser",
    minify: true,
    define: {
      __PRECACHE_PATHS__: JSON.stringify(paths),
      __BUILD_ID__: JSON.stringify(buildId),
    },
  });
  if (!result.success) {
    throw new AggregateError(result.logs, "Service worker build failed");
  }
}

/**
 * Makes dist/ an installable, offline-capable PWA: icons, manifest, manifest links in the pages, and sw.js
 * with the list of files to precache. Run it after the pages are final, because their content sets the build ID.
 */
export async function writePwaFiles(
  outdir: string,
): Promise<{ buildId: string; precached: number }> {
  await writeIconsAndManifest(outdir);
  await linkPagesToManifest(outdir);
  const paths = await precacheList(outdir);
  const buildId = await buildIdOf(outdir, paths);
  await buildServiceWorker(outdir, paths, buildId);
  return { buildId, precached: paths.length };
}
