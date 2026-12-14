# Seamless Film via chained Segments and per-Segment H3 audio

Invoke CE v7 has no text-to-speech, music or audio-mixing nodes, so a Film cannot carry one continuous audio track rendered separately. We therefore export one workflow in which MiniMax H3 voices each Dialogue Line and renders Sounds inside the Segment that holds them, Segment Boundaries never fall inside a Dialogue Line, and Sounds are repeated in every Segment Prompt they span. Each Segment is rendered at the next 17n+5 frame count and trimmed with `extract_video_range` to its exact length plus a 4-frame head that `video_concat` crossfades with the previous Segment, so the joined Film has exactly the Timeline's frame count. Clips reach `video_concat` through a chain of `collect` nodes, the pattern Invoke's own Extend Video workflow uses to keep list order.

## Considered Options

- Separate continuous audio track muxed at the end: rejected, no node can add an audio file to a video.
- One workflow per Scene: rejected, the user wants one seamless result; `useCache` limits re-render cost of the single large graph.
- Trimming only the final concatenated video: rejected, Segment timing would drift from the Timeline and dialogue would land in the wrong Segment.
