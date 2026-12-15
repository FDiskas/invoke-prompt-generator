import type { SegmentContext } from "../segmentContext";

/** A cut closer than this to the clip start is part of the first shot. */
const MIN_CUT_SECONDS = 0.5;
/** A sound that starts and ends this close to the clip edges lasts the whole clip. */
const CLIP_EDGE_SECONDS = 0.5;

type DialogueLine = SegmentContext["dialogueLines"][number];
type Sound = SegmentContext["sounds"][number];

export interface PlannedShot {
  number: number;
  startSec: number;
  endSec: number;
  shotType?: string;
  cameraMoves: SegmentContext["cameraMoves"];
  /** Lines that start in this shot. */
  dialogueLines: DialogueLine[];
  /** Lines that started in an earlier shot and are still spoken when this shot begins. */
  carriedLines: DialogueLine[];
  /** Short ambient sounds that start in this shot, so they stay in sync with its picture. */
  soundEvents: Sound[];
}

function byStart<T extends { fromSec: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.fromSec - b.fromSec);
}

function newShot(
  number: number,
  startSec: number,
  shotType: string | undefined,
): PlannedShot {
  return {
    number,
    startSec,
    endSec: startSec,
    shotType,
    cameraMoves: [],
    dialogueLines: [],
    carriedLines: [],
    soundEvents: [],
  };
}

function lastsWholeClip(sound: Sound, durationSec: number): boolean {
  return (
    sound.fromSec <= CLIP_EDGE_SECONDS &&
    sound.toSec >= durationSec - CLIP_EDGE_SECONDS
  );
}

function shotAt(shots: readonly PlannedShot[], seconds: number): PlannedShot {
  const first = shots[0];
  if (!first) {
    throw new Error("A Segment always has a first shot");
  }
  return shots.findLast((shot) => shot.startSec <= seconds) ?? first;
}

function cutByShotType(context: SegmentContext): PlannedShot[] {
  const moves = byStart(context.cameraMoves);
  let current = newShot(1, 0, moves[0]?.shotType);
  const shots = [current];
  for (const move of moves) {
    if (move.shotType !== current.shotType && move.fromSec >= MIN_CUT_SECONDS) {
      current = newShot(shots.length + 1, move.fromSec, move.shotType);
      shots.push(current);
    }
    current.cameraMoves.push(move);
  }
  shots.forEach((shot, index) => {
    shot.endSec = shots[index + 1]?.startSec ?? context.durationSec;
  });
  return shots;
}

/**
 * Splits a Segment into H3 shots: a new shot type is a cut, a new movement with the same shot type
 * is camera motion inside the shot. Each Dialogue Line and short sound goes to the shot where it
 * starts; a line still spoken at a cut is also carried into the next shot.
 */
export function planShots(context: SegmentContext): PlannedShot[] {
  const shots = cutByShotType(context);
  for (const line of byStart(context.dialogueLines)) {
    shotAt(shots, line.fromSec).dialogueLines.push(line);
    for (const shot of shots) {
      if (line.fromSec < shot.startSec && shot.startSec < line.toSec) {
        shot.carriedLines.push(line);
      }
    }
  }
  for (const sound of byStart(context.sounds)) {
    if (
      sound.kind === "ambient" &&
      !lastsWholeClip(sound, context.durationSec)
    ) {
      shotAt(shots, sound.fromSec).soundEvents.push(sound);
    }
  }
  return shots;
}
