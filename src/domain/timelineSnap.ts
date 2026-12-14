import type { Scene } from "./schema";

const SNAP_DISTANCE_PX = 8;
const MIN_GRID_PX = 10;
const GRID_STEPS_SEC = [0.1, 0.25, 0.5, 1, 2, 5, 10] as const;

export interface SnapOptions {
  /** Edges of other items, the Scene start and the Scene end. */
  points: readonly number[];
  thresholdSec: number;
  gridSec: number;
}

export function gridSecondsFor(pixelsPerSecond: number): number {
  return (
    GRID_STEPS_SEC.find((step) => step * pixelsPerSecond >= MIN_GRID_PX) ??
    GRID_STEPS_SEC.at(-1) ??
    1
  );
}

export function snapPoints(scene: Scene, excludeItemId?: string): number[] {
  const edges = [...scene.cameraMoves, ...scene.dialogueLines, ...scene.sounds]
    .filter((item) => item.id !== excludeItemId)
    .flatMap((item) => [item.startSec, item.endSec]);
  return [...new Set([0, scene.durationSec, ...edges])];
}

/** Snapping to the given edges at the current zoom. */
export function snapOptionsFor(
  points: readonly number[],
  pixelsPerSecond: number,
): SnapOptions {
  return {
    points,
    thresholdSec: SNAP_DISTANCE_PX / pixelsPerSecond,
    gridSec: gridSecondsFor(pixelsPerSecond),
  };
}

export function snapOptions(
  scene: Scene,
  pixelsPerSecond: number,
  excludeItemId?: string,
): SnapOptions {
  return snapOptionsFor(snapPoints(scene, excludeItemId), pixelsPerSecond);
}

function nearestPoint(value: number, options: SnapOptions): number | undefined {
  let best: number | undefined;
  for (const point of options.points) {
    const distance = Math.abs(point - value);
    if (
      distance <= options.thresholdSec &&
      (best === undefined || distance < Math.abs(best - value))
    ) {
      best = point;
    }
  }
  return best;
}

function roundToGrid(value: number, gridSec: number): number {
  return Math.round(Math.round(value / gridSec) * gridSec * 1000) / 1000;
}

/** Snaps a time to the nearest edge within reach, otherwise to the grid. */
export function snapTime(value: number, options: SnapOptions): number {
  return nearestPoint(value, options) ?? roundToGrid(value, options.gridSec);
}

/** Snaps a moving item by whichever of its two edges is closest to an edge; otherwise its start goes to the grid. */
export function snapMoveStart(
  startSec: number,
  lengthSec: number,
  options: SnapOptions,
): number {
  const startPoint = nearestPoint(startSec, options);
  const endPoint = nearestPoint(startSec + lengthSec, options);
  const startDistance =
    startPoint === undefined ? Infinity : Math.abs(startPoint - startSec);
  const endDistance =
    endPoint === undefined
      ? Infinity
      : Math.abs(endPoint - (startSec + lengthSec));
  if (startPoint !== undefined && startDistance <= endDistance) {
    return startPoint;
  }
  if (endPoint !== undefined) {
    return endPoint - lengthSec;
  }
  return roundToGrid(startSec, options.gridSec);
}
