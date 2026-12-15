---
name: h3-shot-rules
description: How the H3 template splits a Segment into shots and places speakers, cross-cut dialogue and short sounds
keywords: [h3, shot, cut, speaker id, scenetrans, sound event, close-up, shotPlan, shotText]
source: H3 guide review with the user 2026-12-15
updated: 2026-12-15
---

### Rule / Fact
- Shots: a new shot type is a cut (`[Shot N] At MM:SS.mmm, the camera cuts to a close-up of <first on-screen speaker>`); a new movement with the same type is camera motion in the shot. A line still spoken at a cut gets "continues seamlessly across the cut" and the next shot "The voice of X (Sn) carries over"; the Assistant adds `<scenetrans>`. Ambient Sounds shorter than the clip are also written in the shot where they start ("A sound is heard: …"). Speaker IDs (S1…) per Segment, in order of first speech. Dialogue is `<d>[Language] text</d>`.
- Speaker IDs (S1…) are per Segment, in order of first speech. Dialogue is `<d>[Language] text</d>`; tone is written "in an annoyed tone" (`tonePhrase`).
- [Shot 1] order: style + framing, keyframe anchor, Character introductions, Scene description, then the timed events.
- Inside every shot, after carried lines: camera moves, short sounds and lines are one list sorted by start time (`timedEvents`); at the same time camera, then sound, then line. Reason: H3 reads the description along the timeline.
- Code: `src/domain/h3/shotPlan.ts` (shots, `carriedLines`, `soundEvents`, `endSec`), `src/domain/h3/shotText.ts` (sentences).

### Why
- The H3 guide wants a cut to show new subject information, appearance at a subject's first appearance, synced diegetic sounds in the timeline, and continuity text plus `<scenetrans>` for speech across a cut.
- The template cannot split spoken words at the cut, so it writes only the continuity sentences and the Assistant adds `<scenetrans>`.

### How to apply
- A whole-clip ambient Sound (starts and ends within 0.5 s of the clip edges) stays only in `overall_soundscape`.

Related: [[h3-prompt-format]]
