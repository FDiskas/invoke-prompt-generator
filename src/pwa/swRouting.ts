/** How the service worker answers one request. */
export type RequestRoute =
  /** Not ours (another origin, not GET, or a file we do not precache): the browser handles it. */
  | { kind: "passThrough" }
  /** A page load: network first, so a deployment shows at once; the precached page when offline. */
  | { kind: "page"; fallbackPath: string }
  /** A precached build file: cache first; hashed names make it safe. */
  | { kind: "precached"; path: string };

export interface RouteInput {
  method: string;
  mode: string;
  url: URL;
  /** The site root the worker controls, with a trailing slash. */
  scopeUrl: URL;
  precachedPaths: ReadonlySet<string>;
}

const INDEX_FILE = "index.html";

/** The precache path of `url` relative to the scope, or undefined when it lies outside the scope. */
function scopePath(url: URL, scopeUrl: URL): string | undefined {
  if (
    url.origin !== scopeUrl.origin ||
    !url.pathname.startsWith(scopeUrl.pathname)
  ) {
    return undefined;
  }
  return decodeURIComponent(url.pathname.slice(scopeUrl.pathname.length));
}

/** The precached page for a navigation: "app/" and "app" map to "app/index.html"; unknown pages to the landing page. */
function pageFallback(
  path: string,
  precachedPaths: ReadonlySet<string>,
): string {
  const directory = path === "" || path.endsWith("/") ? path : `${path}/`;
  const candidates = [path, `${directory}${INDEX_FILE}`];
  return (
    candidates.find((candidate) => precachedPaths.has(candidate)) ?? INDEX_FILE
  );
}

export function routeRequest({
  method,
  mode,
  url,
  scopeUrl,
  precachedPaths,
}: RouteInput): RequestRoute {
  const path = scopePath(url, scopeUrl);
  if (method !== "GET" || path === undefined) {
    return { kind: "passThrough" };
  }
  if (mode === "navigate") {
    return { kind: "page", fallbackPath: pageFallback(path, precachedPaths) };
  }
  return precachedPaths.has(path)
    ? { kind: "precached", path }
    : { kind: "passThrough" };
}

/** Build outputs the worker stores for offline use: pages, bundles, icons, manifest; not source maps or SEO files. */
export function isPrecacheable(path: string): boolean {
  return (
    /\.(?:html|js|css|svg|png|webmanifest)$/.test(path) &&
    !path.endsWith(".map") &&
    path !== "og-image.png"
  );
}
