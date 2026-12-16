---
name: film-url-history
description: Open Film lives in the URL hash /app/#/film/<id> and browser history (useFilmHistory) - Back closes the Film, reload keeps it
keywords: [routing, history, back button, url, hash, deep link, editor, catalog]
source: user bug report 2026-12-15 (Back from a Film went to the landing page)
updated: 2026-12-15
---

### Rule / Fact
`src/navigation/useFilmHistory.ts` (called in `App`) syncs `appStore.film` with `location.hash` (`#/film/<id>`, helpers in `filmRoute.ts`):
- Store → URL: opening or creating a Film pushes a history entry with state `{ filmId }`. Closing it from the UI calls `history.back()` when the current entry is such a pushed entry, else `replaceState` to the catalog URL.
- URL → store: on start and on `popstate`, a hash id opens the Film (unknown id → catalog URL); no hash id closes it.
- `#/example/<id>` (landing "open in editor" links): replaced by the catalog URL first, then a new copy of the example is saved and opened, so Back goes to the catalog and reload makes no second copy. With a Film already open, the link is ignored (no lost edits).

### Why
`view` was only in memory, so browser Back left the app. Hash routing needs no change to nginx, the dev server or the service worker cache (pages are cached without query/hash rules). Rejected: `/app/film/<id>` paths (server and SW routes) and `?film=` (SW cache key).

### How to apply
- New screens that need Back should extend this hook, not call `pushState` elsewhere.
- Store → URL waits until the first URL → store pass finishes (`urlApplied`), or a deep link would be replaced by the catalog before the Film loads.

Related: [[landing-prerender]], [[pwa-auto-update]]
