---
name: landing-prerender
description: Landing page at / is prerendered by build.ts and hydrated; editor lives at /app/; SEO/llms text shares one source
keywords: [landing, seo, prerender, hydrate, ssg, llms.txt, json-ld, sitemap, SITE_URL, app route]
source: user request 2026-12-14
updated: 2026-12-14
---

### Rule / Fact
- `/` = landing (`src/index.html` + `src/landing/`). `build.ts` runs `prerenderLanding()` (renderToString) into `dist/index.html`; `src/landing/main.tsx` hydrates when `#root` has children, else createRoot (dev server sends it empty).
- `/app/` = editor (`src/app/index.html`), client-only, `noindex`.
- Landing text, JSON-LD (WebApplication + HowTo + FAQPage) and `llms.txt` all come from `src/landing/content.ts` (`landing*` keys in translations.json).
- `SITE_URL` env at build adds canonical, og:url, sitemap.xml and absolute llms.txt links.

### Why
User wants good SEO and AI readiness with no backend: static HTML with full content, hydrated for the few interactive parts (Invoke check, copy button, real page origin in the CORS sample).

### How to apply
- Anything that differs between server and browser (e.g. `window.location.origin`) must use `useSyncExternalStore` with a server snapshot, or hydration breaks.
- The Invoke check on the landing runs only on click (`/api/v1/app/version`), so the browser's local-network permission prompt never shows on page load.
- Only `<title>` and the empty `<div id="root"></div>` in the shell are replaced; `prerenderLanding` throws if either is missing.

Related: [[i18n-vertimai]]
