import { type RequestRoute, routeRequest } from "./swRouting";

// The build defines these (see buildPwa.ts): the files of this deployment and an ID derived from their content.
declare const __PRECACHE_PATHS__: readonly string[];
declare const __BUILD_ID__: string;

// The project's TypeScript lib is DOM, not WebWorker; these are the few worker types this file uses.
interface ExtendableEvent extends Event {
  waitUntil(work: Promise<unknown>): void;
}
interface FetchEvent extends ExtendableEvent {
  request: Request;
  respondWith(response: Promise<Response>): void;
}
interface ServiceWorkerScope {
  registration: { scope: string };
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  addEventListener(
    type: "install" | "activate",
    listener: (event: ExtendableEvent) => void,
  ): void;
  addEventListener(type: "fetch", listener: (event: FetchEvent) => void): void;
}

const worker = self as unknown as ServiceWorkerScope;
const CACHE_PREFIX = "film-scene-builder-";
const CACHE_NAME = `${CACHE_PREFIX}${__BUILD_ID__}`;
const scopeUrl = new URL(worker.registration.scope);
const precachedPaths = new Set(__PRECACHE_PATHS__);
const scopedUrl = (path: string) => new URL(path, scopeUrl).href;

// Auto update: a new deployment takes over at once. Pages already loaded keep running their own code;
// the page decides when to reload (see registerServiceWorker.ts).
worker.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(
          __PRECACHE_PATHS__.map(
            (path) => new Request(scopedUrl(path), { cache: "reload" }),
          ),
        ),
      )
      .then(() => worker.skipWaiting()),
  );
});

worker.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME,
            )
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => worker.clients.claim()),
  );
});

async function fromCache(path: string): Promise<Response | undefined> {
  const cache = await caches.open(CACHE_NAME);
  return cache.match(scopedUrl(path));
}

async function networkFirstPage(
  request: Request,
  fallbackPath: string,
): Promise<Response> {
  try {
    return await fetch(request);
  } catch (offline) {
    const cached = await fromCache(fallbackPath);
    if (cached) {
      return cached;
    }
    throw offline;
  }
}

async function cacheFirst(request: Request, path: string): Promise<Response> {
  return (await fromCache(path)) ?? fetch(request);
}

function respond(
  request: Request,
  route: RequestRoute,
): Promise<Response> | undefined {
  switch (route.kind) {
    case "page":
      return networkFirstPage(request, route.fallbackPath);
    case "precached":
      return cacheFirst(request, route.path);
    case "passThrough":
      return undefined;
  }
}

worker.addEventListener("fetch", (event) => {
  const { request } = event;
  const route = routeRequest({
    method: request.method,
    mode: request.mode,
    url: new URL(request.url),
    scopeUrl,
    precachedPaths,
  });
  const response = respond(request, route);
  if (response) {
    event.respondWith(response);
  }
});
