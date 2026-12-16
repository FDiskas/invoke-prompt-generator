---
name: landing-demo
description: Landing demos = video + SVG Timeline from the same example Film; 3 examples (drama, Shorts, product ad); demos.ts registry, public/demos videos, open-in-editor link
keywords: [landing, demo, video, timeline, playhead, scrub, example film, shorts, product ad, public, demos, open in editor]
source: user requests 2026-12-15 (video left, SVG timeline right, drag playhead; three different demos; open each in the editor; no example button in the catalog toolbar)
updated: 2026-12-15
---

### Rule / Fact
- Example Films live in `src/domain/examples/` (`examples.ts` registry: `midnight-ramen` drama 16:9, `cactus-hug` 3D Shorts 9:16, `hush-one` product ad 16:9). Ids are stable: they name the demo videos and the app links.
- Landing demos: `landingDemos()` in `src/landing/demos.ts`, one entry per example; shown as tabs. Video = `public/demos/<exampleId>.mp4`.
- "Open this film in the editor" links to `app/#/example/<id>`; the app saves a new copy and opens it (see [[film-url-history]]). The catalog keeps only its empty-state example button (the user rejected a toolbar button).
- The Timeline is built from the Film (`buildDemoTimeline`), never hand-drawn. Video time maps to Film time by scale (`filmSecondsAt`), because clip joins change the video length a bit.
- `build.ts` copies `public/` (no dotfiles) to `dist/`; the dev server serves `/demos/:file` (Bun.file answers Range requests, so seeking works). The service worker passes `.mp4` through.
- Missing video: a placeholder shows and the Timeline runs on a plain clock. Portrait Films get a narrow video column.

### Why
- One source keeps the Timeline, the editor copy and the video the same.

### How to apply
- **Changing an example Film changes its landing Timeline: render its video again**, or they no longer match.
- New demo: add a Film file + registry id, a `demoOf(...)` entry with title/summary keys, and the mp4.

Related: [[landing-prerender]], [[film-url-history]], [[scene-transitions]]
