import type { TrackName } from "./filmEdits";
import type { Scene, TimedItem } from "./schema";

/** Tracks where items may not overlap: one camera, one speaker at a time. */
const EXCLUSIVE_TRACKS: ReadonlySet<TrackName> = new Set([
  "cameraMoves",
  "dialogueLines",
]);
export const MIN_ITEM_SECONDS = 0.5;

export interface Span {
  startSec: number;
  endSec: number;
}

export function isExclusiveTrack(track: TrackName): boolean {
  return EXCLUSIVE_TRACKS.has(track);
}

function otherItems(
  scene: Scene,
  track: TrackName,
  excludeItemId?: string,
): TimedItem[] {
  return scene[track]
    .filter((item) => item.id !== excludeItemId)
    .sort((a, b) => a.startSec - b.startSec);
}

/** Free time ranges of a track, between the items already on it. */
export function freeGaps(
  scene: Scene,
  track: TrackName,
  excludeItemId?: string,
): Span[] {
  if (!isExclusiveTrack(track)) {
    return [{ startSec: 0, endSec: scene.durationSec }];
  }
  const gaps: Span[] = [];
  let cursor = 0;
  for (const item of otherItems(scene, track, excludeItemId)) {
    if (item.startSec > cursor) {
      gaps.push({ startSec: cursor, endSec: item.startSec });
    }
    cursor = Math.max(cursor, item.endSec);
  }
  if (cursor < scene.durationSec) {
    gaps.push({ startSec: cursor, endSec: scene.durationSec });
  }
  return gaps;
}

function distanceToGap(gap: Span, atSec: number): number {
  if (atSec < gap.startSec) {
    return gap.startSec - atSec;
  }
  return atSec > gap.endSec ? atSec - gap.endSec : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

interface DesiredSpan {
  startSec: number;
  lengthSec: number;
  itemId?: string;
}

/** The free gap nearest to the desired spot that holds at least `minLengthSec`. */
function nearestGap(
  scene: Scene,
  track: TrackName,
  desired: DesiredSpan,
  minLengthSec: number,
): Span | undefined {
  const middle = desired.startSec + desired.lengthSec / 2;
  let best: Span | undefined;
  for (const gap of freeGaps(scene, track, desired.itemId)) {
    if (gap.endSec - gap.startSec < minLengthSec) {
      continue;
    }
    if (!best || distanceToGap(gap, middle) < distanceToGap(best, middle)) {
      best = gap;
    }
  }
  return best;
}

/** Places a new item in the free gap nearest to the drop point, shortening it to fit. */
export function placeNewSpan(
  scene: Scene,
  track: TrackName,
  desired: DesiredSpan,
): Span | undefined {
  const gap = nearestGap(scene, track, desired, MIN_ITEM_SECONDS);
  if (!gap) {
    return undefined;
  }
  const lengthSec = Math.min(desired.lengthSec, gap.endSec - gap.startSec);
  const startSec = clamp(
    desired.startSec,
    gap.startSec,
    gap.endSec - lengthSec,
  );
  return { startSec, endSec: startSec + lengthSec };
}

/** Places a moved item in the nearest free gap where it fits, keeping its length. */
export function placeMovedSpan(
  scene: Scene,
  track: TrackName,
  desired: DesiredSpan,
): Span | undefined {
  const gap = nearestGap(scene, track, desired, desired.lengthSec);
  if (!gap) {
    return undefined;
  }
  const startSec = clamp(
    desired.startSec,
    gap.startSec,
    gap.endSec - desired.lengthSec,
  );
  return { startSec, endSec: startSec + desired.lengthSec };
}

/** Latest end an item may resize to: the next item on an exclusive track, else the Scene end. */
export function maxEndSec(
  scene: Scene,
  track: TrackName,
  item: TimedItem,
): number {
  if (!isExclusiveTrack(track)) {
    return scene.durationSec;
  }
  const next = otherItems(scene, track, item.id).find(
    (other) => other.startSec >= item.startSec,
  );
  return next ? next.startSec : scene.durationSec;
}
