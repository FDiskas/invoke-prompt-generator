---
name: film-draft
description: "Create with AI" toolbar button - Prompt Assistant plans the whole Timeline from a short idea and replaces Scenes, Film music, Segment prompts
keywords: [film draft, create with ai, idea, generate timeline, replace timeline, draftFilm, applyFilmDraft, scene builder]
source: user request 2026-12-17 (AI builds the Scene from a short description, button before Export workflow, warning before confirm)
updated: 2026-12-17
---

### Rule / Fact
- Toolbar button "Create with AI" (`FilmDraftButton`, `src/components/editor/FilmDraftDialog.tsx`) sits right before "Export workflow". Hidden for provider "None"; with no key/model it opens Settings.
- Dialog: idea textarea + optional length (4-120 s, empty = AI chooses 6-30 s). When the Film has Scenes or Film music, a warning `Alert` says what is deleted and the confirm button is destructive "Replace the Timeline".
- `PromptAssistant.draftFilm` (`filmDraftSystemPrompt`) answers JSON with Characters by name, not id. `filmDraftSchema` (`src/domain/filmDraft.ts`) is lenient: a bad element is dropped, unknown enums fall back (movement static, shot medium), null = missing.
- `applyFilmDraft` replaces Scenes, Film music, segmentPrompts; keeps Film settings and every user Character (same name, case-insensitive, wins over the AI's version); adds new Characters; draft Style only when the Film Style is empty. It clips items to the Scene, removes camera/dialogue overlaps, drops lines of unknown speakers, first Scene gets no transition.
- One `editFilm` call, so one Undo step restores the old Timeline.

### Why
- The user wants an empty builder filled from one sentence; overwrite is destructive, so the warning is required before confirm.
- Characters may carry Reference Images and LoRAs that the AI cannot see, so they are never replaced.

### How to apply
- The draft prompt does not carry the H3 guides (token cost); it reuses `EXPAND_RULES`, `NO_VAGUE_WORDS`, `taskScope` (NSFW rule) from `promptAssistant.ts`.
- Dialogue language: the language the user asks for, else the language of the idea.

Related: [[h3-assistant-rules]], [[character-identity]], [[editor-save-undo]]
