import type { Scene, SceneTransitionKind } from "./schema";
import { CROSSFADE_FRAMES, framesToSeconds, secondsToFrames } from "./timing";

/** The `transition` values of Invoke's `video_concat` node. */
export type ConcatTransition = "cut" | "crossfade" | "fade_through_black";

/** How `video_concat` joins a clip to the clip before it. */
export interface ClipJoin {
  transition: ConcatTransition;
  frames: number;
}

export const DEFAULT_TRANSITION_SECONDS = 0.5;
export const MIN_TRANSITION_FRAMES = 2;
/** Longer joins would eat too much of a short Segment and of H3's frame budget. */
export const MAX_TRANSITION_FRAMES = 24;

/** The invisible join between two Segments, also inside one Scene. */
export const SEAMLESS_JOIN: ClipJoin = {
  transition: "crossfade",
  frames: CROSSFADE_FRAMES,
};

const CUT_JOIN: ClipJoin = { transition: "cut", frames: 0 };

const CONCAT_TRANSITION: Record<
  Exclude<SceneTransitionKind, "seamless" | "cut">,
  ConcatTransition
> = {
  crossfade: "crossfade",
  fadeThroughBlack: "fade_through_black",
};

export function transitionFrames(durationSec: number | undefined): number {
  const frames = secondsToFrames(durationSec ?? DEFAULT_TRANSITION_SECONDS);
  return Math.min(
    MAX_TRANSITION_FRAMES,
    Math.max(MIN_TRANSITION_FRAMES, frames),
  );
}

/** The length a crossfade or fade through black really gets, after the frame limits. */
export function transitionSeconds(durationSec: number | undefined): number {
  return framesToSeconds(transitionFrames(durationSec));
}

/** Seamless and cut joins have no length to set. */
export function hasTransitionLength(kind: SceneTransitionKind): boolean {
  return kind === "crossfade" || kind === "fadeThroughBlack";
}

/** How a Scene's first Segment joins the last Segment of the previous Scene. */
export function sceneJoin(scene: Scene): ClipJoin {
  const kind = scene.transition?.kind ?? "seamless";
  switch (kind) {
    case "seamless":
      return SEAMLESS_JOIN;
    case "cut":
      return CUT_JOIN;
    default:
      return {
        transition: CONCAT_TRANSITION[kind],
        frames: transitionFrames(scene.transition?.durationSec),
      };
  }
}

/**
 * Frames the join takes from the head of the next clip on top of its Timeline length. A crossfade
 * blends both clips over its frames, so the next clip renders them extra to keep the Film length.
 * A cut and a fade through black keep the sum of both clips.
 */
export function joinOverlapFrames(join: ClipJoin): number {
  return join.transition === "crossfade" ? join.frames : 0;
}

export function sameJoin(first: ClipJoin, second: ClipJoin): boolean {
  return (
    first.transition === second.transition && first.frames === second.frames
  );
}
