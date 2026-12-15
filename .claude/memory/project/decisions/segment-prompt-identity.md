---
name: segment-prompt-identity
description: Saved Segment Prompts are keyed by sceneId + scenePart, never by Film-wide segment index; old films upgraded in upgradeFilm
keywords: [segment prompt, saved prompt, segmentIndex, sceneId, scenePart, stale, shift, upgrade]
source: user bug report 2026-12-14 (scene 3 of 4 did not follow its description)
updated: 2026-12-15
---

### Rule / Fact
- A saved prompt (`film.segmentPrompts`) belongs to `{ sceneId, scenePart }` (`segmentKey` in `src/domain/segmentPrompts.ts`). Save, reset and keep all go through that key.
- `segmentIndex` in the stored prompt is legacy only. `upgradeFilm` maps it to the Scene its number points to now and drops prompts past the last Segment.
- The Prompt Assistant still answers with `segmentIndex`; the Segments panel maps it to `segmentKey(target.segment)`.

### Why
- Keyed by the Film-wide index, prompts slid to the next Scene when an earlier Scene gained or lost a Segment, or Scenes were added, removed or moved. Scene 3 showed and exported Scene 4's prompt.

### How to apply
- "Write prompts with AI" sends only non-`current` Segments (template + stale); edited stale ones need consent. The fingerprint hashes only the Segment's own `SegmentContext` (own Scene, `continuityMode`, `hasPreviousClip`), so a Scene edit stales only that Scene's Segments; a continuity mode switch stales all.
- Export still uses a stale prompt's text, but the editor lists each stale Segment as a warning (`FilmIssues` `stalePrompts`) and counts it in the export toast.
- Tests: "saved prompts stay with their Scene" in `segmentPrompts.test.ts`, "upgradeFilm ties old prompts to Scenes" in `filmUpgrade.test.ts`.

Related: [[h3-prompt-format]], [[timeline-placement-snapping]]
