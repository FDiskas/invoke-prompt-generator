import type { Character, DialogueLine, Film, TimedItem } from "./schema";

export interface StackedLanes {
  /** Lane of each item, from 0. */
  laneOf: ReadonlyMap<string, number>;
  laneCount: number;
}

/** Puts overlapping items on separate lanes: each item takes the first lane that is free at its start. */
export function stackInLanes(items: readonly TimedItem[]): StackedLanes {
  const laneEnds: number[] = [];
  const laneOf = new Map<string, number>();
  const byStart = [...items].sort((a, b) => a.startSec - b.startSec);
  for (const item of byStart) {
    const freeLane = laneEnds.findIndex((endSec) => endSec <= item.startSec);
    const lane = freeLane === -1 ? laneEnds.length : freeLane;
    laneEnds[lane] = item.endSec;
    laneOf.set(item.id, lane);
  }
  return { laneOf, laneCount: laneEnds.length };
}

/** One Dialogue row of the Timeline; `speaker` is undefined for lines whose speaker is gone. */
export interface DialogueLane {
  speaker?: Character;
}

function hasKnownSpeaker(film: Film, line: DialogueLine): boolean {
  return film.characters.some((character) => character.id === line.speakerId);
}

/** A Dialogue row per Character, plus one row for lines whose speaker is gone. */
export function dialogueLanes(film: Film): DialogueLane[] {
  const lanes: DialogueLane[] = film.characters.map((speaker) => ({
    speaker,
  }));
  const hasOrphanLines = film.scenes.some((scene) =>
    scene.dialogueLines.some((line) => !hasKnownSpeaker(film, line)),
  );
  return hasOrphanLines || lanes.length === 0 ? [...lanes, {}] : lanes;
}

/** The lines of one Scene that belong to a Dialogue row. */
export function linesInLane(
  film: Film,
  lines: readonly DialogueLine[],
  lane: DialogueLane,
): DialogueLine[] {
  return lines.filter((line) =>
    lane.speaker
      ? line.speakerId === lane.speaker.id
      : !hasKnownSpeaker(film, line),
  );
}
