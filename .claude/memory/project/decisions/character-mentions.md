---
name: character-mentions
description: Scene descriptions mention Characters as @[Name]; tags under the field insert/drag them; prompts render name or <Subject N>
keywords: [mention, character reference, scene description, tag, @[Name], subject label, rename]
source: user request 2026-12-14 (reference a character in "What happens" via tags under the textarea)
updated: 2026-12-14
---

### Rule / Fact
- Mention format `@[Name]` (`src/domain/characterMentions.ts`); brackets allow spaces. Matching is by Character name.
- `SceneDescriptionField`: one tag per Film Character under the textarea; click inserts at the last cursor/selection (end if never focused) with spaces as needed; native HTML drag puts the text where it lands.
- `setSceneDescription` adds every mentioned Character to the Scene. `renameCharacter` rewrites the mentions; the name field edits through `useGestureEdit`, so typing through an empty or colliding name does not lose mentions.
- `sceneAction(context, naming)` renders mentions with `naming.refer`: the name in base prompts, `<Subject N>` in Ref2VA for a present Character with an image, else the name. The Assistant rules say to keep that naming; "Expand with AI" must keep `@[Name]` as written.

### Why
- A visible text marker keeps the plain textarea (no rich editor) and lets the same description work in both prompt formats.

### How to apply
- A mention of a name no Character has is written as the bare name.

Related: [[h3-prompt-format]], [[film-length-auto-fit]]
