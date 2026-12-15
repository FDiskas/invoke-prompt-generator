---
name: character-identity
description: How Character identity is kept across Scenes: Ref2VA images, verbatim appearance per segment, frame-chain notice
keywords: [identity, face, body, height, character drift, reference mode, frame chain, appearance, notice]
source: user report 2026-12-14 (character loses face and body between scenes; image added but film in frame chain)
updated: 2026-12-15
---

### Rule / Fact
- Only reference mode (Ref2VA) gives H3 the Character images; frame chain keeps identity only by appearance text, Character LoRAs and the previous last frame (ADR 0002).
- `filmNotices` (`validation.ts`) warns when the Film is in frame chain and a Scene Character has an image; `FilmIssues` offers "Use reference mode". Counted as an export warning.
- Ref2VA retention line: "<name>'s identity, face, hair, body build, height and clothing are retained."
- Assistant rule: in every segment a Character appears, state every fact of its appearance text in the same words (face, hair, age, build, height, clothing); never shorten it. Observed failure: AI compressed a long appearance to "a beautiful adult woman wearing … attire", so later Scenes lost the look.
- Image reference `detail` follows Film quality (`REFERENCE_DETAIL` in `workflowBuilder.ts`): `high`/`ultra` → `max` (2048 px), `low`/`medium` → `match` (generation size), for Scene start and Character images alike. Decided by the user 2026-12-15: `max` is slower, so only the high qualities pay for it.
- Appearance field hint asks for age, face, hair, height, build and clothing.

### Why
- Users add an image and expect it to work in frame chain; the only earlier signal was a small hint under the image.

### How to apply
- Strongest identity in frame chain: a Character LoRA, or a Scene start image that shows the Character.

Related: [[h3-prompt-format]], [[character-mentions]]
