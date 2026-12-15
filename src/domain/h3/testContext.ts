import type { SegmentContext } from "../segmentContext";

type Character = SegmentContext["characters"][number];
type CameraMove = SegmentContext["cameraMoves"][number];
type DialogueLine = SegmentContext["dialogueLines"][number];

/** A plain Segment context for prompt tests; override only what a test needs. */
export function segmentContext(
  change: Partial<SegmentContext> = {},
): SegmentContext {
  return {
    segmentIndex: 0,
    sceneTitle: "Cafe",
    sceneDescription: "A small cafe at dawn",
    scenePart: { index: 0, count: 1 },
    sceneStartSec: 0,
    sceneEndSec: 10,
    sceneDurationSec: 10,
    durationSec: 10,
    start: "text",
    continuityMode: "frameChain",
    hasPreviousClip: false,
    characters: [],
    cameraMoves: [],
    dialogueLines: [],
    sounds: [],
    ...change,
  };
}

export function character(
  name: string,
  change: Partial<Character> = {},
): Character {
  return {
    name,
    appearance: "",
    voice: "",
    hasReferenceImage: false,
    offScreen: false,
    ...change,
  };
}

export function cameraMove(
  fromSec: number,
  change: Partial<CameraMove> = {},
): CameraMove {
  return {
    fromSec,
    toSec: fromSec + 2,
    shotType: "medium",
    movement: "static",
    amplitude: "normal",
    speed: "normal",
    ...change,
  };
}

export function line(
  speaker: string,
  fromSec: number,
  change: Partial<DialogueLine> = {},
): DialogueLine {
  return {
    fromSec,
    toSec: fromSec + 2,
    speaker,
    language: "Lithuanian",
    tone: "neutral",
    text: "Labas",
    voiceover: false,
    ...change,
  };
}
