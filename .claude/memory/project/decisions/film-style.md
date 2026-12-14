---
name: film-style
description: Film Style opens Shot 1 of every Segment Prompt; a Scene may override it or turn it off
keywords: [style, film style, scene style, prompt, preset, anchor]
source: user decision 2026-12-14 (chose Film + Scene override)
updated: 2026-12-14
---

### Rule / Fact
- `film.style` (optional text) is the look of the whole Film. `scene.style`: undefined = use Film Style, "" = no Style, text = override.
- The resolved Style (`sceneStyle` in `src/domain/filmStyle.ts`) opens `[Shot 1]` in a base H3 prompt ("[Shot 1] Anime style, a wide shot frames …"), or is the first sentence of `detailed_description` in a Ref2VA prompt. The Prompt Assistant keeps it word for word.
- Presets in `STYLE_PRESETS` (live-action cinematic, documentary, UGC smartphone, 2D, 3D CG, claymation, watercolor, vintage 16mm, anime) plus custom text.
- `SegmentContext.style` is present only when non-empty, so Films without a Style keep their old fingerprints (prompts do not turn stale).

### Why
- The user wants one look kept across all Scenes. The user chose to allow a Scene override (for example a flashback) and accepted the risk of a visible jump at the cut.

### How to apply
- Old Films in IndexedDB have no `style` field; always read it as optional.

Related: [[timeline-placement-snapping]], [[h3-prompt-format]]
