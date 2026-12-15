---
name: film-length-auto-fit
description: Film length = sum of Scenes on every edit; items/Film music clipped to Scene/Film end; Scene resize edits from gesture start
keywords: [film duration, fit to scenes, fitFilmToScenes, clip items, scene resize, useGestureEdit, durationMismatch]
source: user request 2026-12-14 (music/sound stuck outside a shortened scene, film length mismatch)
updated: 2026-12-14
---

### Rule / Fact
- The Film length is not editable. The store's `editFilm` and `upgradeFilm` run `fitFilmToScenes` (`src/domain/filmEdits.ts`): Film length = sum of Scenes; Timeline items are shortened to their Scene end, or dropped when less than 0.5 s would stay; Film music is shortened to the Film end the same way.
- Scene length changes (Timeline handle, Inspector field) go through `useGestureEdit`: each step edits the Film as it was when the gesture began. The gesture ends on pointer up or field blur.

### Why
- Items that stuck out of a shortened Scene could not be moved back (a move needs a gap that holds the full length), and the Film/Scenes length mismatch blocked export.
- Clipping on every step of a drag or of typing ("20" → "2" → "25") would lose items for good; editing from the gesture start restores them when the Scene grows again.

### How to apply
- `durationMismatch` validation stays, but cannot fire for an edited or loaded Film.

Related: [[timeline-placement-snapping]]
