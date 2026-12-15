---
name: invoke-v7-model-fields
description: H3 model loader fields, transformer task variants (FL2VA/Ref2VA), slim installs, how the app picks Invoke models and checks the setup
keywords: [invoke, form fields, exposed, invoke url, default url, model loader, components_only, main model, transformer, fl2va, ref2va, variant, text encoder, qwen3-vl, slim install, turbo lora, already applied, settings, validation]
source: invoke v7.0.0 minimax_h3_model_loader.py and minimax_h3_denoise.py; user test runs 2026-12-14
updated: 2026-12-15
---

### Rule / Fact
- `minimax_h3_model_loader` 1.4.0: `model` (main, diffusers), `transformer_model` (main, **checkpoint**), `text_encoder_model` (Qwen3-VL single file, `ModelType.Qwen3VLEncoder`), `task_variant_override` ("fl2va" | "ref2va", not exported).
- Each H3 transformer config has `variant` "fl2va" or "ref2va". The loader stamps it on the transformer; `minimax_h3_denoise` stops the run when **references go to an FL2VA transformer**, or when a **Ref2VA transformer gets no references**. One workflow has one loader, so every Segment must match the transformer task.
- A Ref2VA folder's `transformer_ref/` is not loadable: reference mode always needs a single-file Ref2VA transformer.
- A **slim (components-only)** install has no text encoder (and no usable transformer): the run stops unless single files are set. The main model record has `components_only: true` (in `GET /api/v2/models/`), so the app can detect it. Error: "This MiniMax H3 model folder has no text encoder weights - it is a components-only (slim) install" (`load/model_loaders/minimax_h3.py`, raised when the folder's `text_encoder/` has no weight files).
- Loader field `text_encoder_model` accepts base `minimax-h3`, type `qwen3_vl_encoder`, format `checkpoint`. Generic Qwen3-VL encoders have base `any` and do not fit; the H3 truncated encoder has base `minimax-h3`.
- One `GET /api/v2/models/` (no `model_type`), sorted by `catalogOf` (`src/invoke/invokeModels.ts`): base minimax-h3 only; checkpoint mains split by `variant` into `fl2vaTransformers` / `ref2vaTransformers` / `otherTransformers` (no variant); type `/qwen3.?vl|text.?encoder/i` → text encoders; `lora` → LoRAs.
- Invoke URL defaults to `http://localhost:9090` (`DEFAULT_INVOKE_URL`, `src/landing/content.ts`); `loadSettings` turns a blank saved URL back into the default. When the model list fails at export, `createFilmWorkflow` exports without models and image names (the editor shows the unreachable warning); image upload errors still fail the export. Source: user request 2026-12-15.
- Every workflow field that depends on the Invoke install (loader models, every LoRA loader `lora`, every `image` node) is always a form field (`exposedFields`, labelled), filled in or empty, so the user can change it in Invoke's View tab. Source: user request 2026-12-15.
- Settings keys: `invokeMainModelKey`, `invokeFl2vaTransformerKey`, `invokeRef2vaTransformerKey`, `invokeTextEncoderKey`, `invokeTurboLoraKey`. "" = automatic, `"folder"` (`MODEL_FOLDER`) = use the main model folder.
- `chooseModels(catalog, choice, continuityMode)`: user pick, else the only main model, the only transformer **of the mode's own variant**, the only text encoder, a LoRA named "turbo". A transformer without a variant is offered but never guessed.
- `checkInvokeSetup` (`src/invoke/invokeSetup.ts`): Invoke unreachable, no main model, Turbo on without Turbo LoRA, LoRA no longer installed are **warnings**. Reference mode without a Ref2VA transformer **blocks the export** (`blocksExport`): the run is sure to fail. Quick fixes: Open Settings, Use frame chain.
- Invoke stops with `LoRA "<key>" already applied to transformer` when one LoRA is in the chain twice; the builder drops repeats by key (`withoutRepeatedLoras`).

### Why
- Users hit, in order: empty Model field, a repeated LoRA, "no text encoder weights" (slim install), and "FL2VA task checkpoint cannot consume references" (FL2VA file picked for reference mode).
- Most setup checks stay warnings: the user can fix fields in the Invoke form. The Ref2VA check blocks because a user exported past the warning and the run failed.

### How to apply
- The text encoder choice "From the H3 model folder" (`MODEL_FOLDER`) on a `components_only` main model gives the slim-install error.
- LoRAs without `invokeModel` cannot be compared; the user can still pick a repeat in the Invoke form.

Related: [[invoke-v7-workflow-json]], [[invoke-v7-video-nodes]]
