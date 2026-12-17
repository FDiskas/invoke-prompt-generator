---
name: h3-assistant-rules
description: Prompt Assistant system prompts — per-kind expansion rules, H3 rules repeated in SEGMENTS_TASK, refusal handling, text-only output
keywords: [prompt assistant, system prompt, expand, music, voice, vague words, refusal, scenetrans, dialogue verbatim, nsfw, safety settings]
source: best-practice review with the user 2026-12-15 (H3 guide + artificialstudio.ai H3 tutorial); user requirement text-only
updated: 2026-12-17
---

### Rule / Fact
- `SEGMENTS_TASK` repeats the guide rules the AI broke or could break, because the long guide hides them: no vague quality/mood words (`NO_VAGUE_WORDS`), camera as type+amplitude+speed, soundscape 1-4 sentences without dialogue, music by instruments/tempo/rhythm/volume (keep `N/A`), screen text quoted and untranslated, no new `[Shot N]` or cut, dialogue and voiceover "lips … closed" kept exactly.
- Description expansion (`expandSystemPrompt(kind)`) has one rule per `DescriptionKind` in `EXPAND_RULES`. Film music and Sounds of kind music use kind `music` (instruments/tempo, no mood); `voice` asks for age, gender, pitch, timbre, rate, accent.
- Dialogue text goes into `<d>` exactly as typed (only trimmed); the template adds no final full stop.
- NSFW switch (Settings → Assistant, `AppSettings.nsfw`, default off) applies to every Assistant call through `ContentMode` ("safe" | "nsfw"). `MATURE_CONTENT_RULE` in `taskScope()`: safe = non-graphic, cinematic; nsfw = keep explicit acts and words verbatim, no euphemism, every character an adult. Gemini nsfw requests send `safetySettings` BLOCK_NONE for the 4 adjustable harms. OpenAI has no such switch.
- No default Style when the Film Style is empty: the user chose to keep "no Style" (2026-12-15), so [Shot 1] then starts with the framing.

### Why
- The guide text is ~4-8k words before the task; short rules in the task are followed more reliably than rules buried in the guide.
- The H3 guide forbids mood words for music and wants dialogue punctuation verbatim; with kind `sound` the AI did not know a text was music and could add mood words.
- New cuts from the AI would break the user's camera plan and overload short clips.

### How to apply
- The safe rule made the AI soften explicit text; the user asked for the NSFW switch to stop that.
- NSFW rule only in `taskScope()` (before the long guides) was enough for Expand but not for Write prompts: the AI still paraphrased the act and added "keep the framing non-explicit / face and upper body" sentences. So `SEGMENTS_CONTENT_RULE` repeats it as task rule 5, after the guides. Rules for Write prompts belong in the task, not only in the role.
- Refusals of explicit video prompts depend on the model, not only the provider: with NSFW on, `gpt-6.3-astra` refused Write prompts ("I can't help generate a photorealistic video featuring explicit sexual activity…"), `gpt-5.4-mini` wrote them well. A refusal is the model's own policy, not the app's prompt: tell the user to pick another model. Do not hide the video purpose from the model to get past it. Declined Segments keep the template, which already carries the user's text word for word.
- LLMs sometimes put a refusal ("I can't create a photorealistic video prompt…") in a prompt field. System prompts carry `TASK_SCOPE` (text-only film editor, non-graphic mature themes) and `ANSWER_CONTRACT` (no refusal text; give the draft unchanged). `writeSegmentPrompts` drops any answer without `overall_soundscape` and returns it in `declined` (`{ segmentIndex, answer }`, answer "" when the AI left the Segment out); those Segments keep the template, and the panel's warning toast lists each AI answer (cut to 300 chars) and stays open until closed, so the user sees why.
- The Assistant must only ever produce text (user requirement). `providers.ts`: `MEDIA_OR_NON_CHAT_MODEL` filters image/video/audio models out of both model lists, and `complete()` throws on such a name (an old saved model is not re-checked by the list). Gemini sends `responseModalities: ["TEXT"]`; OpenAI uses Chat Completions with no `tools`/`audio`, so it cannot make media. Answers keep text parts only.

Related: [[h3-prompt-format]], [[h3-shot-rules]]
