---
name: scene-transitions
description: Scene Transition (seamless/cut/crossfade/fade through black) per Scene; concat nodes per run of equal joins; overlap rules
keywords: [transition, video_concat, crossfade, cut, fade through black, head overlap, segment join]
source: user request 2026-12-14 (transitions between scenes)
updated: 2026-12-15
---

### Rule / Fact
- `scene.transition` (optional `{kind, durationSec}`) sets how the Scene joins the previous one; undefined = seamless (4-frame crossfade, same as inside a Scene). First Scene shows no control.
- `src/domain/sceneTransition.ts`: `sceneJoin` → `ClipJoin {transition, frames}` with Invoke names; length clamped to 2–24 frames, default 0.5 s.
- `Segment.join` holds each clip's join. `headOverlapFrames` = crossfade frames only; cut and fade_through_black keep the sum of clip lengths. A long crossfade shortens the Scene's first span (`findSegmentBoundaries(scene, firstSpanMaxFrames)`) to stay within 345 frames.
- A `cut` into a Scene gives its first Segment `start: "text"` (`segmentStart` in `segmentation.ts`): no I2VA from the previous last frame, else the cut looks like a continuation. In reference mode the previous tail stays as `<Video 1>` `continuity` (weak) for identity. Other transitions still start from the previous frame. Decided by the user 2026-12-15.
- `workflowBuilder.joinRuns`: one `video_concat` per run of equal joins, chained in order; last node is "Film" (not intermediate), earlier ones "Film part N". All-seamless Films keep a single node.

### Why
- `video_concat` (v7.0.0, 1.3.0) applies one `transition` + `transition_frames` to every join. Crossfade consumes frames from both clips (total = sum − frames per join); fade_through_black and cut keep the sum. Values: `cut | crossfade | fade_through_black`, frames 0–240.

### How to apply
- A Scene in a new place (e.g. a product studio after a street) needs a `cut` (or its own start image): crossfade and fade through black start it I2VA from the previous last frame, so H3 keeps the old place.
- Each clip must hold the transition's head and tail frames, or Invoke raises; very short Scenes with long fades are not validated yet.

Related: [[segment-prompt-identity]], [[invoke-v7-video-nodes]]
