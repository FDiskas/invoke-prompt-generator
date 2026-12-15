---
name: voice-only-characters
description: Narrator / off-screen voice = Character with offScreen true; lines always voiceover, never shown, no image or LoRA in the workflow.
keywords: [narrator, voiceover, off-screen, voice only, dialogue, speaker, h3, lips]
source: user request 2026-12-15 (voice without an actor, per H3 voiceover technique)
updated: 2026-12-15
---

### Rule / Fact
- A speaker with no actor on screen (narrator, phone voice) is a Character with `offScreen: true` ("Voice only" switch in the Character Inspector). It keeps name, voice and language; appearance, reference image and LoRAs are hidden in the UI.
- One rule decides voiceover: `isVoiceover(film, line)` in `src/domain/segmentContext.ts` (line flag OR voice-only speaker). The Timeline icon, the Inspector switch (locked on) and the Segment Context all use it.
- H3 text (`src/domain/h3/shotText.ts`): a voice-only Character is never introduced as "is in the scene". Its line reads `Narrator (S1) says in an off-screen voiceover: <d>…</d> while everyone on screen keeps their lips completely closed.` An on-screen speaker's voiceover keeps `while X's lips remain completely closed.`
- `shownCharacters()` feeds `workflowBuilder` images and LoRAs; voice-only Characters bring neither. `hasReferenceImage` is false for them, so they get no `<Subject N>`. Validation ignores their images.
- When a Dialogue Line is dropped and the Film has no Characters, the toast offers "Add a narrator" (voice only) and "Add a character".

### Why
The H3 guide (base-en.txt 4.4) gives every off-screen human voice an `(Sx)` ID, uses the exact phrase `says in an off-screen voiceover`, and needs a closed-lips sentence, or H3 animates a visible mouth to the narration. A voice-only Character gives the stable ID and voice description across Segments; a nameless "narrator" speaker field was rejected because it would have no stable voice text.

### How to apply
- Any new code that lists Characters for the picture (images, LoRAs, subjects, appearance) must skip `offScreen` ones.
- The Prompt Assistant rule for `offScreen` Characters is in `promptAssistant.ts` ("keep the sentence that everyone on screen keeps their lips completely closed").

Related: [[h3-prompt-format]], [[h3-shot-rules]], [[character-identity]]
