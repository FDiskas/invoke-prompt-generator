import { newId } from "./factories";
import {
  addScene,
  MIN_SCENE_SECONDS,
  roundToHundredths,
  updateScene,
} from "./filmEdits";
import type { PlacedScene } from "./sceneCopies";
import type { Film, Scene, TimedItem } from "./schema";
import { MIN_ITEM_SECONDS } from "./trackPlacement";

function cutsThrough(item: TimedItem, atSec: number): boolean {
  return item.startSec < atSec && atSec < item.endSec;
}

/**
 * Where a Scene can be split nearest to `atSec`: a Dialogue Line is never cut, and both parts keep
 * at least `MIN_SCENE_SECONDS`. Undefined when no such point exists.
 */
export function sceneSplitPoint(
  scene: Scene,
  atSec: number,
): number | undefined {
  const candidates = [
    roundToHundredths(atSec),
    ...scene.dialogueLines.flatMap((line) => [line.startSec, line.endSec]),
  ];
  const allowed = candidates.filter(
    (candidate) =>
      candidate >= MIN_SCENE_SECONDS &&
      candidate <= scene.durationSec - MIN_SCENE_SECONDS &&
      !scene.dialogueLines.some((line) => cutsThrough(line, candidate)),
  );
  return allowed.reduce<number | undefined>(
    (best, candidate) =>
      best === undefined || Math.abs(candidate - atSec) < Math.abs(best - atSec)
        ? candidate
        : best,
    undefined,
  );
}

function isLongEnough(item: TimedItem): boolean {
  return item.endSec - item.startSec >= MIN_ITEM_SECONDS;
}

/** The part of each item before `atSec`; an item cut in two keeps its id here. */
function partBefore<T extends TimedItem>(
  items: readonly T[],
  atSec: number,
): T[] {
  return items
    .filter((item) => item.startSec < atSec)
    .map((item) => ({ ...item, endSec: Math.min(item.endSec, atSec) }))
    .filter(isLongEnough);
}

/** The part of each item after `atSec`, moved to the new Scene's time, with new ids. */
function partAfter<T extends TimedItem>(
  items: readonly T[],
  atSec: number,
): T[] {
  return items
    .filter((item) => item.endSec > atSec)
    .map((item) => ({
      ...item,
      id: newId(),
      startSec: roundToHundredths(Math.max(item.startSec, atSec) - atSec),
      endSec: roundToHundredths(item.endSec - atSec),
    }))
    .filter(isLongEnough);
}

/**
 * Cuts a Scene in two at the nearest allowed point (see `sceneSplitPoint`). The first part keeps the
 * Scene's id, start image and transition; the second part follows it seamlessly with the same
 * description and Characters. Undefined when the Scene is gone or too short to split.
 */
export function splitScene(
  film: Film,
  sceneId: string,
  { atSec, secondTitle }: { atSec: number; secondTitle: string },
): PlacedScene | undefined {
  const index = film.scenes.findIndex((scene) => scene.id === sceneId);
  const scene = film.scenes[index];
  const cutSec = scene && sceneSplitPoint(scene, atSec);
  if (!scene || cutSec === undefined) {
    return undefined;
  }
  const second: Scene = {
    ...scene,
    id: newId(),
    title: secondTitle,
    durationSec: roundToHundredths(scene.durationSec - cutSec),
    startImageId: undefined,
    transition: undefined,
    dialogueLines: partAfter(scene.dialogueLines, cutSec),
    sounds: partAfter(scene.sounds, cutSec),
    cameraMoves: partAfter(scene.cameraMoves, cutSec),
  };
  const shortened = updateScene(film, sceneId, {
    durationSec: cutSec,
    dialogueLines: partBefore(scene.dialogueLines, cutSec),
    sounds: partBefore(scene.sounds, cutSec),
    cameraMoves: partBefore(scene.cameraMoves, cutSec),
  });
  return { film: addScene(shortened, second, index + 1), sceneId: second.id };
}
