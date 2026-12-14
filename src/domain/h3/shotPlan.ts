import type { SegmentContext } from "../segmentContext";

/** A cut closer than this to the clip start is part of the first shot. */
const MIN_CUT_SECONDS = 0.5;

export interface PlannedShot {
  number: number;
  startSec: number;
  shotType?: string;
  cameraMoves: SegmentContext["cameraMoves"];
  dialogueLines: SegmentContext["dialogueLines"];
}

function byStart<T extends { fromSec: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.fromSec - b.fromSec);
}

/**
 * Splits a Segment into H3 shots: a new shot type is a cut, a new movement with the same shot type
 * is camera motion inside the shot. Each Dialogue Line goes to the shot where it starts.
 */
export function planShots(context: SegmentContext): PlannedShot[] {
  const moves = byStart(context.cameraMoves);
  let current: PlannedShot = {
    number: 1,
    startSec: 0,
    shotType: moves[0]?.shotType,
    cameraMoves: [],
    dialogueLines: [],
  };
  const shots = [current];
  for (const move of moves) {
    if (move.shotType !== current.shotType && move.fromSec >= MIN_CUT_SECONDS) {
      current = {
        number: shots.length + 1,
        startSec: move.fromSec,
        shotType: move.shotType,
        cameraMoves: [],
        dialogueLines: [],
      };
      shots.push(current);
    }
    current.cameraMoves.push(move);
  }
  for (const line of byStart(context.dialogueLines)) {
    const shot =
      shots.findLast((candidate) => candidate.startSec <= line.fromSec) ??
      shots[0];
    shot?.dialogueLines.push(line);
  }
  return shots;
}
