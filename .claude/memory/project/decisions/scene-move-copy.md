---
name: scene-move-copy
description: Scenes move by a grip handle (first/second half of target = before/after), copy/paste/duplicate/split whole Scenes with new ids
keywords: [scene, reorder, move, drag, grip, copy, paste, duplicate, clipboard, pointerWithin]
source: user request 2026-12-14 (move scenes incl. start/end, copy and paste scenes)
updated: 2026-12-15
---

### Rule / Fact
- A Scene moves by dragging the grip at the left of its header (`SceneMoveHandle`, payload `existingScene`). Pointer on the first half of a target Scene = before it, second half = after it, "Drop a scene here" = end (`sceneDropIndex` in `dropRules.ts`, `moveSceneTo` in `filmEdits.ts`). A new Scene from the Library uses the same rule.
- Scene drags use `pointerWithin` collision; everything else keeps `rectIntersection` (`dropTargetDetection` in `EditorView.tsx`). `DropPosition.pointerSec` comes from `activatorEvent.clientX + delta.x`.
- Ctrl+C on a selected Scene keeps a Scene snapshot; Ctrl+V pastes a copy after the selected Scene (or the Scene of the selected item), or at the end; Ctrl+D and the Inspector copy button duplicate right after. `src/domain/sceneCopies.ts`: new ids for the Scene and its items, title + "(copy)", Characters deleted since the copy are dropped. The copy has no saved prompts (new sceneId → template).

- Split: `src/domain/sceneSplit.ts` cuts a Scene in two (toolbar "Cut scene" button, disabled until a Scene is selected, and Inspector scissors = middle; click on a red Segment boundary label = that frame). The point moves off any Dialogue Line, both parts ≥ `MIN_SCENE_SECONDS`; items across the cut are split, parts < `MIN_ITEM_SECONDS` dropped. Part 1 keeps id, start image, transition; part 2 is seamless, same description/Characters, title "{title} (2)".

### Why
- A grip, not the whole header: the header click selects the Scene, and a header as wide as a long Scene would make a huge drag overlay that picks the wrong drop target.

### How to apply
- The clipboard lives in `useEditorShortcuts` (a ref), so it is lost when the editor remounts.

Related: [[timeline-placement-snapping]], [[segment-prompt-identity]]
