---
name: h3-prompt-format
description: Segment Prompts use the official MiniMax H3 prompt format (T2VA/I2VA fields, Ref2VA six sections); rules come from the h3-prompt-writing skill
keywords: [h3, prompt format, t2va, i2va, ref2va, segment prompt, prompt assistant, speaker id, shot]
source: user decision 2026-12-14 (template + assistant, full guide text, Ref2VA format, music/voiceover/camera fields)
updated: 2026-12-14
---

### Rule / Fact
- The rules live in `.agents/skills/h3-prompt-writing/references/base-en.txt` and `ref-en.txt` (`.claude/skills/h3-prompt-writing` is a symlink to it).
- Template (`src/domain/promptTemplate.ts`, `src/domain/h3/`): frame-chain mode gives T2VA (text start) or I2VA (previous segment or Scene start image is `<Picture 1>`). Reference mode gives the six Ref2VA sections; it falls back to the base format when a Segment has no reference.
- Ref2VA labels follow the workflow's reference order (`workflowBuilder.referenceSockets`): Scene start image = `<Picture 1>`, then Character images; previous clip tail = `<Video 1>`. Change both together.
- Shots: a new shot type is a cut (`[Shot N] At MM:SS.mmm, …`); a new movement with the same type is camera motion in the shot. Speaker IDs (S1…) per Segment, in order of first speech. Dialogue is `<d>[Language] text</d>`.
- The Scene description is the scene's backbone: the template puts it word for word after the [Shot 1] framing ("… frames the scene. <description>."), **only in the Scene's first Segment** (`Segment.scenePart.index === 0`); later parts continue from the previous clip. The Assistant must keep every action of it, in English, split over the Scene's Segments by `scenePart`, never repeated.
- Ambient Sounds → `overall_soundscape`; Sounds of kind music → `non_diegetic_music` (else `N/A`).
- The Prompt Assistant gets the template draft per Segment plus the full guide text (the Ref2VA guide only in reference mode), imported as `.txt` from the skill folder.

### Why
- H3 is trained on this format; a free-form prompt loses speaker sync, cut timing and reference binding.
- Repeating the description in later Segments of a Scene makes H3 restart the action (the user expected the description to drive the scene, AI only to enrich it).
- Full guide text keeps one source of truth; costs about 4-8k extra tokens per Assistant call (accepted).

### How to apply
- The context shape changed, so prompts saved before this change show as stale.

Related: [[film-style]], [[timeline-placement-snapping]]
