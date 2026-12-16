---
name: pwa-auto-update
description: PWA design — build-generated sw.js precache + build ID, network-first pages, skipWaiting auto update, editor asks before reload
keywords: [pwa, service worker, sw.js, offline, manifest, icons, auto update, precache, storage persist]
source: user decision 2026-12-14 ("add the PWA with auto update")
updated: 2026-12-16
---

### Rule / Fact
- `src/pwa/buildPwa.ts` (called last in `build.ts`): draws PNG icons (`appIcon.ts` + own `png.ts` encoder), writes `manifest.webmanifest`, adds manifest links to both pages, lists precacheable dist files, builds `src/pwa/sw.ts` → `dist/sw.js` with `__PRECACHE_PATHS__` and `__BUILD_ID__` (sha256 of the precached files).
- Worker: install → precache + `skipWaiting()`; activate → delete other `film-scene-builder-*` caches + `clients.claim()`. Routing in `swRouting.ts`: navigations network-first with precached fallback; precached files cache-first; other origins/non-GET pass through.
- Page side (`registerServiceWorker.ts`): production only; `controllerchange` after a page was already controlled = new version. Landing ignores it; `useAppUpdate` reloads the catalog at once and shows a "Save and reload" toast in the editor: `saveNow()` then `location.reload()`, so the `#/film/<id>` hash reopens the same Film.

### Why
- Films live only in IndexedDB; installed PWAs + `storage.persist()` protect them from eviction (Safari's 7-day limit for websites).
- Network-first pages make each deployment visible at once; no lazy chunks exist, so a running page never needs files of an older build.
- No Workbox: the worker is ~2 KB and fully tested via `swRouting.ts`.
- No PIL/rsvg in the devcontainer, so icons are rasterized in TS at build time.

### How to apply
- New HTML page: add it to `PAGES` in `buildPwa.ts` with its `pathToRoot`.
- Adding `import()` lazy chunks breaks the "old page never needs old files" assumption: then keep old caches until all clients reload.
- Do not close the Film before the editor reload: `closeFilm()` clears the hash, so the reload lands on the catalog (`/app/`) — users saw this as a bug.
- An IndexedDB schema bump must handle `onblocked` from old open tabs.

Related: [[deployment-nginx]], [[landing-prerender]]
