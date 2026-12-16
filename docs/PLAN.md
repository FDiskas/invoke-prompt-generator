# Film Scene Builder — Plan

A browser-only app. The user builds a **Film** on a **Timeline** and exports **one Invoke CE v7 workflow JSON**. That workflow renders the Film as seamless MiniMax H3 video with sound. Terms follow [GLOSSARY.md](../GLOSSARY.md).

## Target platform facts (Invoke CE v7.0.0)

- MiniMax H3 is a **local** model. It generates video **with audio**. It runs at 24 fps, and a clip has 90–345 frames on a 17n+5 grid (~3.75–14.4 s).
- Nodes used: `minimax_h3_model_loader`, `minimax_h3_text_encoder`, `minimax_h3_lora_collection_loader`, `minimax_h3_frame_conditioning`, `minimax_h3_reference`, `minimax_h3_ideal_dimensions`, `minimax_h3_denoise`, `minimax_h3_latents_to_video`, `video_frame_extract`, `video_concat`, `extract_video_range`.
- Invoke has no TTS, music or audio-mix nodes. See [ADR 0001](adr/0001-seamless-film-via-frame-chaining-and-per-segment-audio.md).
- Frame conditioning (FL2VA) and reference conditioning (Ref2VA) cannot be used together. Each Film picks a **Continuity Mode**. See [ADR 0002](adr/0002-continuity-mode-frame-chain-or-reference.md).
- Workflow JSON uses `meta.version: "4.0.0"`. Node `data.version` values are pinned to the v7.0.0 source.

## Functional requirements

### Film
- A Film has a target duration, a Quality Level, an Aspect Ratio (16:9, 9:16, 1:1, …), a seed, Film LoRAs and a Character library.
- Quality Levels, from fewest to most pixels: Low = 768 lowres (768 px long edge), Medium = 480p draft, High = 544p draft, Ultra = 768 highres (H3 native, 768 px short edge).

### Timeline editor
- The Timeline has these tracks: Camera Moves, Characters, Dialogue Lines, Sounds. Scenes are the top-level blocks.
- The user drags elements from a library panel onto the tracks.
- Scenes must fill the whole Film duration with no gaps. Export is blocked until they do, and the editor shows the difference.
- A **Character** has a name, an appearance description, an optional Reference Image, a voice, a default language and optional Character LoRAs (each with a weight).
- A **Dialogue Line** has a speaker, an addressee, the text, the language and the tone.
  - The app estimates its duration (~2.5 words/s). The user can adjust it by dragging.
  - A line can be at most ~14 s. The app offers to split a longer line.
  - Lines must not overlap.
- A **Sound** is a text description over a time range. There are no audio files.
- A **Camera Move** is a shot type plus a movement over a time range. There is one camera only.
- A Scene can have a start Reference Image.

### Segmentation
- The app derives Segments from the Timeline. Each Segment is at most 345 frames, and its length snaps to 17n+5.
- A Segment Boundary falls only at a Scene change, a Camera Move change or the end of a Dialogue Line. It never falls inside a Dialogue Line.
- The total length is exact: each Segment is rendered at the next grid length and trimmed with `extract_video_range` to its own length plus a 4-frame crossfade head.

### Segment Prompts
- Segment Prompts are written in English. Dialogue Line text stays in its original language, in quotes, with the language named.
- Every Segment Prompt includes the Sounds that the Segment spans, so the atmosphere does not change between Segments.
- Without a Prompt Assistant, prompts are built from templates. With one, the assistant translates, expands and writes the prompts.
- The user can edit Segment Prompts. After a Timeline change, the affected prompts become **Stale Segment Prompts**. The app never overwrites user edits without confirmation.

### Workflow export
- The export is one workflow for the whole Film, downloaded as a `.json` file. Nothing runs through the Invoke API.
- The first frame of each Segment is set by these rules, in order:
  - If the Segment is the first in a Scene that has a start Reference Image, it starts from that image.
  - Otherwise, if it is the first Segment of the Film, it is text-to-video.
  - Otherwise, it starts from the last frame of the previous Segment (`video_frame_extract`, frame -1).
- In reference mode, the previous Segment's tail, the Scene start image and the Character Reference Images go through `minimax_h3_reference_conditioning` instead of frame conditioning.
- A Turbo LoRA slot (6 steps) is on by default; without it the workflow uses 50 steps.
- Each Segment gets a LoRA collection: the Film LoRAs plus the LoRAs of the Characters present in it.
- Each Segment uses the seed `Film seed + Segment index`. The Film seed is one **Seed** field in the Invoke form, with Invoke's dice (shuffle) button, so a new random seed changes every Segment.
- `video_concat` joins the Segments with a short audio crossfade.
- **Without an Invoke Connection**, images and LoRAs become exposed form fields with clear labels (for example "Scene 2 – Start image").

### Prompt Assistant
- The user can set a Gemini and/or an OpenAI API key. Keys are stored only in IndexedDB.
- The model list comes from the provider's models endpoint. Calls use plain `fetch` from the browser.

### Invoke Connection (optional)
- The user can set the Invoke URL and, if sign-in is on, an access token. The app then lists LoRAs with base `minimax_h3` and uploads Reference Images, so the exported workflow is complete. Invoke may need a CORS setting for this.

### Catalog
- The Catalog lives in IndexedDB. For each Film it stores the full editable state and the last Segment Prompts. It does not store workflow JSON.
- Export is one `.json` file with all Films or a selection. Images are embedded as base64. API keys and Invoke IDs are **excluded**.
- On import, if a Film with the same ID exists, the user chooses: overwrite or create a copy.

### UI
- The UI is in English. i18n uses the vertimai translate-template, so Lithuanian can be added later.

## Technical choices

- Bun + React 19 + Tailwind + shadcn (existing template), with no backend.
- Libraries: `@dnd-kit/core`, `zustand`, `idb`, `zod`.
- `bun test` covers:
  - the segmenter: the 17n+5 grid, the exact total, no Segment Boundary inside a Dialogue Line;
  - the workflow builder: every edge points to an existing node and field.
- The user runs the final import check in a real Invoke.

## Milestones

1. Domain model and Catalog (IndexedDB, export/import).
2. Timeline editor with drag & drop.
3. Segmentation and template Segment Prompts.
4. Workflow JSON builder and download. **First usable export.**
5. Prompt Assistant (Gemini / OpenAI, model choice, Stale Segment Prompts).
6. Invoke Connection (LoRA list, image upload).

## Known risks

- H3 speech quality in non-English languages is not verified.
- The MiniMax H3 bundle is about 85 GB and needs a strong GPU. The render time for a 3-minute Film is long.
- A small visual drift can still show at Segment joins, even with last-frame chaining.
