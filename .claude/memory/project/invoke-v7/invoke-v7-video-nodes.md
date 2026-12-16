---
name: invoke-v7-video-nodes
description: InvokeAI 7.0 video/audio nodes — MiniMax H3 local model limits, LoRA, chaining and concat; no TTS or audio mixing
keywords: [minimax-h3, video, audio, lora, concat, frame-extract, tts, ltx2, wan]
source: research of invoke-ai/InvokeAI tag v7.0.0 (invokeai/app/invocations/), released 2026-12-06
updated: 2026-12-15
---

### Rule / Fact
- MiniMax H3 is a **local** model (~85 GB, no API key). Nodes: `minimax_h3_model_loader, _text_encoder, _lora_loader, _lora_collection_loader, _frame_conditioning (first/last frame I2V), _reference, _hybrid_overlay, _ideal_dimensions, _denoise, _latents_to_video`.
- H3 generates video **with audio**. 24 fps, 90–345 frames on a 17n+5 grid (~3.75–14.38 s). Resolutions: 768 highres, 768 lowres, 544p, 480p; aspect 1:4–4:1, 32 px grid.
- Chaining: `video_frame_extract` with `frame_index: -1` gives last frame. `video_concat` joins clips (cut/crossfade) and merges their audio into one AAC track.
- **No** TTS, music, or audio-mix nodes. No Hailuo / MiniMax API nodes. Hosted providers are image-only.
- `video_concat` 1.3.0: `transition` `cut|crossfade|fade_through_black` (default cut), `transition_frames` 0–240 (default 8), one setting for every join. Crossfade length = sum − frames per join; cut and fade_through_black keep the sum (fade takes frames//2 from the tail, rest from the head). See [[scene-transitions]].
- `For`/`ForReturn` loop nodes exist (v7).
- `minimax_h3_denoise` raises if `frame_conditioning` (FL2VA) and `reference_conditioning` (Ref2VA) are both wired; Ref2VA also needs the single-file Ref2VA transformer in the loader. See docs/adr/0002.
- Ref2VA references (`minimax_h3/minimax_h3_reference.py`): `minimax_h3_image_reference.detail` is `max` (default, 2048 px short edge, "highest fidelity", slower) or `match` (scaled to the generation pixel area, e.g. ~480x848 at 480p 9:16). The text encoder gets the same resized images. Video references ignore `detail` (768-class canvas).
- `minimax_h3_video_reference.conditioning`: `video_audio` (default) | `video` | `audio`. Labels are numbered per modality in list order; a video with sound adds `<Audio j>` before `<Video k>`. List order must be the same in text encoder and Reference Conditioning. Caps: 9 images, 3 videos, 3 audio, 12 total.
- H3 native canvas is a 768 px short edge (max 768x1344); 480p and very few steps are off-distribution.
- `minimax_h3_ideal_dimensions.target_resolution` (Invoke UI text): `768 highres` = native, short edge 768, cap 768x1344; `768 lowres` = **long** edge 768 (16:9 ≈ 768x432, smaller than 480p); `480p`/`544p` = draft, short edge 480/544. App Quality follows pixel count (`TARGET_RESOLUTION` in `workflowBuilder.ts`, user decision 2026-12-15): Low = 768 lowres, Medium = 480p, High = 544p, Ultra = 768 highres. Example Films use Ultra.
- List order into `video_concat` / reference lists: chain `collect` nodes (`collect_k.collection` ← `collect_{k-1}.collection`, plus one `item`), as the bundled "Extend Video - MiniMax H3" workflow does.
- `minimax_h3_denoise.num_frames` is a string enum ("90".."345"); `minimax_h3_reference_conditioning.num_frames` is an int and must match.

### Why
Determines what the scene builder can export: sound and dialogue can only come from H3 prompting per segment, not from a separate audio track.

### How to apply
- Do not plan a separate continuous audio track inside the workflow; there is no node to mux one.
- Segment length must snap to 17n+5 frames.
- Pinned node versions and fields live in `src/invoke/nodeCatalog.ts`; `WorkflowGraph` rejects unknown inputs/outputs.

Related: [[invoke-v7-workflow-json]]
