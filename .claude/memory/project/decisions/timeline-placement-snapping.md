---
name: timeline-placement-snapping
description: Timeline tracks - no overlap on camera/dialogue, sounds stack in lanes, one Dialogue row per Character; snap to edges then grid
keywords: [timeline, snapping, overlap, camera, dialogue, sound, zoom, dnd-kit, pan, wheel, film duration, fit to scenes]
source: user requests 2026-12-14 (snapping, no camera overlap, wheel zoom, Character rows + splitter, Film music + duplicate, pan)
updated: 2026-12-15
---

### Rule / Fact
- `cameraMoves` and `dialogueLines` are exclusive tracks: items never overlap. `sounds` may overlap.
- A new item goes to the free gap nearest its drop point and is shortened to fit (min 0.5 s). A moved item goes to the nearest gap where its full length fits; otherwise it stays.
- Snap order: other item edges and Scene start/end within 8 px, else a grid step that depends on zoom (at least 10 px).
- Dialogue is shown as one row per Character (plus an "Unknown speaker" row for orphan lines). Dropping a line on a row sets its speaker; dragging a line up or down changes its speaker. The no-overlap rule still covers the whole Scene, across all rows.
- Overlapping Sounds stack in lanes (`stackInLanes`); the Sounds row is as tall as the most lanes in any Scene.
- A splitter between Timeline and Segments panel sets the Timeline height (localStorage `editor.timelineHeight`); double-click fits to content. `InspectorSplitter` at the Inspector's left edge sets its width (`editor.inspectorWidth`, 280 px to 60% of the window, default 320); double-click resets. Both use `useStoredSize`.
- Film music (`film.music`, `src/domain/filmMusic.ts`) is a Film-time row under all Scenes: items may overlap (stacked lanes), stay inside the Film, snap to Scene starts and other music edges. New Film music plays from the drop point to the Film end. `segmentContext` adds the overlapping part to each Segment as a music Sound.
- Duplicate/copy/paste (`src/domain/itemCopies.ts`): Ctrl+D or the Inspector copy button puts a copy right after the original (nearest free gap on exclusive tracks); Ctrl+C / Ctrl+V pastes into the selected Scene at the same time from the Scene start; a pasted dialogue line brings its speaker into the Scene. The clipboard is in memory only.
- Mouse wheel zooms the Timeline around the cursor. Shift+wheel and sideways wheel/trackpad (|deltaX| > |deltaY|) scroll natively. Dragging empty space (left button, not on `button`/`[role=button]`/inputs) or the middle button anywhere pans.
- Film length follows the Scenes automatically: see [[film-length-auto-fit]].
- Code: `src/domain/trackPlacement.ts`, `src/domain/timelineSnap.ts`, `src/domain/trackLanes.ts`, `src/components/editor/dropRules.ts`.

### Why
- One camera only (GLOSSARY: Camera Move) and no overlapping dialogue (one speaker gives a clearer H3 prompt).
- "Gap at the drop point" only failed when the drop landed on an existing item; "nearest gap" fixes that.

### How to apply
- A refused drop says why: no room (`timelineNoRoom`), or, for a Dialogue Line in a Film without Characters, `dialogueNeedsCharacter` with an action that adds "New character" and places the line. An unchanged Film is not committed, so it adds no undo step.
- Cut in two (`src/domain/itemSplit.ts`): sounds, camera moves, Film music and Dialogue Lines split at the middle, both parts keep the description (a Dialogue Line splits its words), each part ≥ `MIN_ITEM_SECONDS`.
- Validation still reports `cameraOverlap` / `dialogueOverlap` for data imported from older files.

Related: [[timeline-zoom]], [[i18n-vertimai]]
