import { describe, expect, test } from "bun:test";
import { isPrecacheable, type RouteInput, routeRequest } from "./swRouting";

const SCOPE = new URL("https://films.example.com/");
const PRECACHED = new Set([
  "index.html",
  "app/index.html",
  "chunk-abcd1234.js",
]);

function route(url: string, overrides: Partial<RouteInput> = {}) {
  return routeRequest({
    method: "GET",
    mode: "cors",
    url: new URL(url),
    scopeUrl: SCOPE,
    precachedPaths: PRECACHED,
    ...overrides,
  });
}

describe("routeRequest", () => {
  test("leaves requests to Invoke on another origin to the browser", () => {
    expect(route("http://localhost:9090/api/v1/app/version")).toEqual({
      kind: "passThrough",
    });
  });

  test("leaves non-GET requests to the browser", () => {
    expect(
      route("https://films.example.com/chunk-abcd1234.js", { method: "POST" }),
    ).toEqual({
      kind: "passThrough",
    });
  });

  test("serves a precached bundle from the cache", () => {
    expect(route("https://films.example.com/chunk-abcd1234.js")).toEqual({
      kind: "precached",
      path: "chunk-abcd1234.js",
    });
  });

  test("leaves files outside the precache to the network", () => {
    expect(route("https://films.example.com/llms.txt")).toEqual({
      kind: "passThrough",
    });
  });

  test("falls back to the landing page for the site root", () => {
    expect(route("https://films.example.com/", { mode: "navigate" })).toEqual({
      kind: "page",
      fallbackPath: "index.html",
    });
  });

  test("falls back to the editor page for app/", () => {
    expect(
      route("https://films.example.com/app/", { mode: "navigate" }),
    ).toEqual({
      kind: "page",
      fallbackPath: "app/index.html",
    });
  });

  test("falls back to the editor page for app without a slash", () => {
    expect(
      route("https://films.example.com/app", { mode: "navigate" }),
    ).toEqual({
      kind: "page",
      fallbackPath: "app/index.html",
    });
  });

  test("falls back to the landing page for an unknown page", () => {
    expect(
      route("https://films.example.com/missing", { mode: "navigate" }),
    ).toEqual({
      kind: "page",
      fallbackPath: "index.html",
    });
  });

  test("ignores the query string when it picks the fallback page", () => {
    expect(
      route("https://films.example.com/app/?film=1", { mode: "navigate" }),
    ).toEqual({
      kind: "page",
      fallbackPath: "app/index.html",
    });
  });
});

describe("isPrecacheable", () => {
  test("keeps pages, bundles, icons and the manifest", () => {
    const kept = [
      "index.html",
      "chunk-a.js",
      "chunk-a.css",
      "favicon-a.svg",
      "icons/icon-192.png",
      "manifest.webmanifest",
    ];
    expect(kept.filter(isPrecacheable)).toEqual(kept);
  });

  test("skips source maps and SEO files", () => {
    expect(
      ["chunk-a.js.map",
        "robots.txt",
        "sitemap.xml",
        "llms.txt",
        "og-image.png"].filter(
        isPrecacheable,
      ),
    ).toEqual([]);
  });
});
