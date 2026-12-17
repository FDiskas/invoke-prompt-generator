---
name: assistant-model-suitability
description: Prompt Assistant model picker - searchable Combobox in groups (recommended/light/older versions/not usable), unusable models shown but disabled
keywords: [assistant, model, nsfw, sfw, openai, gemini, filter, rating, gemma, responses api, token limit, shutdown_date, fine-tuned, metadata, settings]
source: user decisions 2026-12-15 (show all and label; then Combobox with disabled unusable models)
updated: 2026-12-17
---

### Rule / Fact
- `src/assistant/modelSuitability.ts` rates each listed model: `recommended`, `light` (mini/nano/lite/4o) or `unsuitable` with a `ModelProblem`. `rankModels` sorts: tier, then newest generation (first number in the name), then name (alias before dated snapshot).
- `groupModels` splits ranked models into `recommended`, `light`, `olderVersions` (dated snapshot whose alias is listed too), `unsuitable`. `-healthcare`/`-medical` variants are `specialPurpose`.
- `src/components/settings/ModelPicker.tsx`: shadcn Combobox (`Popover modal` + `Command`) with search and group headings. Only the first recommended model gets a "Best choice" `Badge`. Unsuitable models are listed, disabled, with a short grey reason. A selected light or unsuitable model (an older saved choice) gets an `Alert` under the field. Media/non-chat models stay hidden ([[h3-assistant-rules]]).
- Metadata used. Gemini `models.list`: `supportedGenerationMethods` (must have `generateContent`), `inputTokenLimit`/`outputTokenLimit` (below 64k in or 32k out = unsuitable). OpenAI `/v1/models`: only `id`, `created`, `owned_by`, `shutdown_date`; any announced `shutdown_date` = unsuitable (`shutdownAnnounced`, date in the label). No capability, endpoint or token fields on OpenAI, so the rest is name patterns.
- No content-policy metadata (SFW/NSFW, moderation) in either model list, so no per-model SFW tag: it would be a guess. Whether a model accepts explicit adult content is found only by trying it (OpenAI models differ), see [[h3-assistant-rules]].
- Unused on purpose: Gemini `thinking`, `temperature`, `topP/topK`, `version`, `description` (no deprecation field; text is not reliable); OpenAI `created`, `owned_by`.
- OpenAI fine-tuned models (`ft:<base>:org::id`) are listed and rated as their base model (`openAiBaseModel`).

### Why
- `writeSegmentPrompts` sends all Segments in one call: ~10-15k tokens of H3 guide in, up to ~20k tokens out for a long film.
- The app uses OpenAI Chat Completions: `-pro`, `codex`, `deep-research`, `computer-use` models answer only on the Responses API.
- Gemma 3 on the Gemini API returns 400 for `systemInstruction` and JSON mode.
- UX review with the user: a "recommended" badge on 24 of 30 models said nothing, and dated copies doubled the list, so groups replaced per-item badges. Unusable models are disabled, not hidden (user decision). Rejected: remembering models that failed at run time. Prefer general patterns and API metadata over exact model names: names change every few months.

### How to apply
- Default provider is Gemini (`DEFAULT_SETTINGS`), so new users see "Set up AI to write prompts" until they add a key. Provider "None" is an explicit expert choice: show no AI button or AI hint anywhere (source: user, 2026-12-15).
- Stored settings keep their old `assistantProvider`; a user who saved any setting before Gemini became the default still has "None".
- A new model family that fails: add a pattern and a test case in `modelSuitability.test.ts`; add a `ModelProblem` + `settingsModel*` translation only for a new reason.

Related: [[h3-assistant-rules]], [[i18n-vertimai]]
