---
name: h3-prompt-format
description: Segment Prompts use the official MiniMax H3 prompt format (T2VA/I2VA fields, Ref2VA six sections); rules come from the h3-prompt-writing skill
keywords: [h3, prompt format, t2va, i2va, ref2va, segment prompt, prompt assistant, speaker id, shot]
source: user decision 2026-12-14 (template + assistant, full guide text, Ref2VA format, music/voiceover/camera fields)
updated: 2026-12-15
---

### Rule / Fact
- The rules live in `.agents/skills/h3-prompt-writing/references/base-en.txt` and `ref-en.txt` (`.claude/skills/h3-prompt-writing` is a symlink to it).
- Template (`src/domain/promptTemplate.ts`, `src/domain/h3/`): frame-chain mode gives T2VA (text start) or I2VA (previous segment or Scene start image is `<Picture 1>`). Reference mode gives the six Ref2VA sections; it falls back to the base format when a Segment has no reference.
- Ref2VA labels follow the workflow's reference order (`workflowBuilder.referenceSockets`): Scene start image = `<Picture 1>`, then Character images; previous clip tail = `<Video 1>`, its sound = `<Audio 1>` (the tail reference is `video_audio`, so Invoke labels it). Every Ref2VA prompt with `<Video 1>` defines `<Audio 1>`, adds task type `audio reference` and an `<Audio 1>` retention line (`reference` inside a Scene; `weak_reference` for a Scene with its own start image or a new Scene from the previous last frame, because the new place has its own ambience). Change both together.
- Shot, speaker, dialogue and sound placement rules: see [[h3-shot-rules]].
- The Scene description is the scene's backbone: the template puts it word for word in [Shot 1] after the framing, anchor and Character introductions ("… frames the scene. <anchor> <Name, appearance, is in the scene.> <description>."), **only in the Scene's first Segment** (`Segment.scenePart.index === 0`); later parts continue from the previous clip. The Assistant extends, never replaces: it keeps the user's description sentences word for word (faithful per-sentence translation when not English), adds its detail as new sentences around them, and splits the sentences over the Scene's Segments by `scenePart`, never repeated. System prompt order is `SEGMENTS_ROLE` → H3 guides → `SEGMENTS_TASK` (4 grouped rules, "the user's words stay" first, rules win over the guides). The task goes last because the guides' examples teach a full rewrite; with rules first and ~2.5k words of guide after them, the AI overwrote the description.
- A Scene's first Segment that starts from the previous clip (`opensNextScene`: start previousSegment, scenePart 0) keeps the look but starts the new action: base anchor "It begins from <Picture 1>, the last frame of the previous scene…"; Ref2VA video role `nextScene`. Only later parts of a Scene say "keeping … positions … and motion".
- Ambient Sounds → `overall_soundscape`; Sounds of kind music → `non_diegetic_music` (else `N/A`).
- The Prompt Assistant gets the template draft per Segment plus the full guide text (the Ref2VA guide only in reference mode), imported as `.txt` from the skill folder.

### Why
- H3 is trained on this format; a free-form prompt loses speaker sync, cut timing and reference binding.
- Repeating the description in later Segments of a Scene makes H3 restart the action (the user expected the description to drive the scene, AI only to enrich it).
- Full guide text keeps one source of truth; costs about 4-8k extra tokens per Assistant call (accepted).

### How to apply
- The context shape changed, so prompts saved before this change show as stale.
- LLMs sometimes put a refusal ("I can't create a photorealistic video prompt…") in a prompt field. System prompts carry `TASK_SCOPE` (text-only film editor, non-graphic mature themes) and `ANSWER_CONTRACT` (no refusal text; give the draft unchanged). `writeSegmentPrompts` drops any answer without `overall_soundscape` and returns it in `declinedSegmentIndexes`; those Segments keep the template and the panel shows a warning toast.
- The Assistant must only ever produce text (user requirement). `providers.ts`: `MEDIA_OR_NON_CHAT_MODEL` filters image/video/audio models out of both model lists, and `complete()` throws on such a name (an old saved model is not re-checked by the list). Gemini sends `responseModalities: ["TEXT"]`; OpenAI uses Chat Completions with no `tools`/`audio`, so it cannot make media. Answers keep text parts only.

Related: [[h3-shot-rules]], [[film-style]], [[timeline-placement-snapping]]
