---
name: timeline-zoom
description: Timeline zoom per Film - fit to width on first open, last manual zoom kept in localStorage, Fit button forgets it
keywords: [timeline, zoom, fit, pixelsPerSecond, localStorage]
source: user request 2026-12-15 (timeline too compressed on open; keep last zoom)
updated: 2026-12-15
---

### Rule / Fact
`src/components/editor/timelineZoom.ts`: on opening a Film the editor uses the zoom the user chose before for that Film (localStorage `editor.timelineZoom.<filmId>`), else fits the Film to the width (`fitZoom(sceneAreaWidth(width), totalSceneSeconds)`). Every manual zoom (wheel, slider, buttons) is stored; the Fit button forgets it, so the Film fits again on the next open. Fit also scrolls the Timeline to its start (the scroller has `data-timeline-scroller`).

### Why
A fixed 16 px/s made short Films tiny. Zoom is a view setting of this browser, so it is not part of the Film or the catalog export.

### How to apply
- `sceneAreaWidth` subtracts the label column, the end drop box (w-44 + m-2) and a scrollbar allowance; change it when those widths change.
- Zoom limits and `clampZoom` live only in `timelineZoom.ts`.

Related: [[timeline-placement-snapping]]
