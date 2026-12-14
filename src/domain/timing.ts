export const FPS = 24;
export const MIN_GENERATED_FRAMES = 90;
export const MAX_GENERATED_FRAMES = 345;
const FRAME_GRID_STEP = 17;
const FRAME_GRID_OFFSET = 5;

/** Frames that each Segment shares with the previous one in the crossfade of `video_concat`. */
export const CROSSFADE_FRAMES = 4;

/** Longest Segment the Timeline may ask for, after the crossfade head is added. */
export const MAX_SEGMENT_FRAMES = MAX_GENERATED_FRAMES - CROSSFADE_FRAMES;

export const MAX_DIALOGUE_SECONDS = 14;

export function secondsToFrames(seconds: number): number {
  return Math.round(seconds * FPS);
}

export function framesToSeconds(frames: number): number {
  return frames / FPS;
}

/** Smallest frame count on H3's 17n+5 grid that holds `frames`. */
export function snapUpToFrameGrid(frames: number): number {
  if (frames > MAX_GENERATED_FRAMES) {
    throw new RangeError(
      `${frames} frames exceed the H3 maximum of ${MAX_GENERATED_FRAMES}`,
    );
  }
  const atLeastMinimum = Math.max(frames, MIN_GENERATED_FRAMES);
  const steps = Math.ceil(
    (atLeastMinimum - FRAME_GRID_OFFSET) / FRAME_GRID_STEP,
  );
  return steps * FRAME_GRID_STEP + FRAME_GRID_OFFSET;
}
