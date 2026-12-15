import {
  type Film,
  LEGACY_CAMERA_MOVEMENTS,
  type SegmentPrompt,
} from "./schema";
import { fitFilmToScenes } from "./filmEdits";
import { segmentKey } from "./segmentPrompts";
import { deriveSegments } from "./segmentation";

/** Brings a Film saved by an earlier version up to the current schema and fits it to its Scenes. */
export function upgradeFilm(film: Film): Film {
  const upgraded = {
    ...film,
    scenes: film.scenes.map((scene) => ({
      ...scene,
      cameraMoves: scene.cameraMoves.map((move) => ({
        ...move,
        movement: LEGACY_CAMERA_MOVEMENTS[move.movement] ?? move.movement,
      })),
    })),
  };
  return fitFilmToScenes({
    ...upgraded,
    segmentPrompts: tiePromptsToScenes(upgraded),
  });
}

/**
 * Older Films saved a prompt under its Film-wide Segment number. Ties each one to the Scene that
 * number points to now, and drops prompts whose Segment no longer exists.
 */
function tiePromptsToScenes(film: Film): SegmentPrompt[] {
  const segments = deriveSegments(film);
  return film.segmentPrompts.flatMap(({ segmentIndex, ...saved }) => {
    if (saved.sceneId !== undefined) {
      return [saved];
    }
    const segment = segments[segmentIndex ?? segments.length];
    return segment ? [{ ...saved, ...segmentKey(segment) }] : [];
  });
}
