---
name: timeline-placement-snapping
description: Timeline tracks - camera and dialogue tracks are exclusive (no overlap), sounds may overlap; items snap to edges then grid
keywords: [timeline, snapping, overlap, camera, dialogue, sound, zoom, dnd-kit]
source: user request 2026-12-14 (camera snapping, no camera overlap, wheel zoom)
updated: 2026-12-14
---

### Rule / Fact
- `cameraMoves` and `dialogueLines` are exclusive tracks: items never overlap. `sounds` may overlap.
- A new item goes to the free gap nearest its drop point and is shortened to fit (min 0.5 s). A moved item goes to the nearest gap where its full length fits; otherwise it stays.
- Snap order: other item edges and Scene start/end within 8 px, else a grid step that depends on zoom (at least 10 px).
- Mouse wheel zooms the Timeline around the cursor; Shift+wheel scrolls.
- Code: `src/domain/trackPlacement.ts`, `src/domain/timelineSnap.ts`, `src/components/editor/dropRules.ts`.

### Why
- One camera only (GLOSSARY: Camera Move) and no overlapping dialogue (one speaker gives a clearer H3 prompt).
- "Gap at the drop point" only failed when the drop landed on an existing item; "nearest gap" fixes that.

### How to apply
- Validation still reports `cameraOverlap` / `dialogueOverlap` for data imported from older files.

Related: [[i18n-vertimai]]
