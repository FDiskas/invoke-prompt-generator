---
name: invoke-v7-video-nodes
description: InvokeAI 7.0 video/audio nodes — MiniMax H3 local model limits, LoRA, chaining and concat; no TTS or audio mixing
keywords: [minimax-h3, video, audio, lora, concat, frame-extract, tts, ltx2, wan]
source: research of invoke-ai/InvokeAI tag v7.0.0 (invokeai/app/invocations/), released 2026-12-06
updated: 2026-12-14
---

### Rule / Fact
- MiniMax H3 is a **local** model (~85 GB, no API key). Nodes: `minimax_h3_model_loader, _text_encoder, _lora_loader, _lora_collection_loader, _frame_conditioning (first/last frame I2V), _reference, _hybrid_overlay, _ideal_dimensions, _denoise, _latents_to_video`.
- H3 generates video **with audio**. 24 fps, 90–345 frames on a 17n+5 grid (~3.75–14.38 s). Resolutions: 768 highres, 768 lowres, 544p, 480p; aspect 1:4–4:1, 32 px grid.
- Chaining: `video_frame_extract` with `frame_index: -1` gives last frame. `video_concat` joins clips (cut/crossfade) and merges their audio into one AAC track.
- **No** TTS, music, or audio-mix nodes. No Hailuo / MiniMax API nodes. Hosted providers are image-only.
- `For`/`ForReturn` loop nodes exist (v7).
- `minimax_h3_denoise` raises if `frame_conditioning` (FL2VA) and `reference_conditioning` (Ref2VA) are both wired; Ref2VA also needs the single-file Ref2VA transformer in the loader. See docs/adr/0002.
- List order into `video_concat` / reference lists: chain `collect` nodes (`collect_k.collection` ← `collect_{k-1}.collection`, plus one `item`), as the bundled "Extend Video - MiniMax H3" workflow does.
- `minimax_h3_denoise.num_frames` is a string enum ("90".."345"); `minimax_h3_reference_conditioning.num_frames` is an int and must match.

### Why
Determines what the scene builder can export: sound and dialogue can only come from H3 prompting per segment, not from a separate audio track.

### How to apply
- Do not plan a separate continuous audio track inside the workflow; there is no node to mux one.
- Segment length must snap to 17n+5 frames.
- Pinned node versions and fields live in `src/invoke/nodeCatalog.ts`; `WorkflowGraph` rejects unknown inputs/outputs.

Related: [[invoke-v7-workflow-json]]
