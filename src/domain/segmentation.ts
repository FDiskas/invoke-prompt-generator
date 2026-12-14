import type {
  CameraMove,
  DialogueLine,
  Film,
  Scene,
  Sound,
  TimedItem,
} from "./schema";
import {
  CROSSFADE_FRAMES,
  MAX_SEGMENT_FRAMES,
  secondsToFrames,
  snapUpToFrameGrid,
} from "./timing";

const MIN_PREFERRED_SEGMENT_FRAMES = 24;

export type SegmentStart = "text" | "sceneImage" | "previousSegment";

/** Which part of its Scene a Segment is: `index` counts from 0, `count` is the Scene's Segment count. */
export interface ScenePart {
  index: number;
  count: number;
}

/** A Timeline item clipped to one Segment, with frames counted from the Segment's own start. */
export interface SegmentItem<T extends TimedItem> {
  item: T;
  startFrame: number;
  endFrame: number;
}

export interface Segment {
  index: number;
  sceneId: string;
  sceneIndex: number;
  /** First frame of the Segment on the Film Timeline. */
  filmStartFrame: number;
  /** Frames this Segment contributes to the Film. */
  frameCount: number;
  /** Frames at the head that the crossfade shares with the previous Segment. */
  headOverlapFrames: number;
  /** Frame count H3 renders, on the 17n+5 grid; the clip is trimmed down to `frameCount + headOverlapFrames`. */
  generatedFrames: number;
  start: SegmentStart;
  scenePart: ScenePart;
  characterIds: string[];
  dialogueLines: SegmentItem<DialogueLine>[];
  sounds: SegmentItem<Sound>[];
  cameraMoves: SegmentItem<CameraMove>[];
}

interface FrameSpan {
  startFrame: number;
  endFrame: number;
}

export function deriveSegments(film: Film): Segment[] {
  const segments: Segment[] = [];
  let filmCursor = 0;
  film.scenes.forEach((scene, sceneIndex) => {
    const sceneFrames = secondsToFrames(scene.durationSec);
    const spans = findSegmentBoundaries(scene);
    spans.forEach((span, spanIndex) => {
      const index = segments.length;
      const headOverlapFrames = index === 0 ? 0 : CROSSFADE_FRAMES;
      const frameCount = span.endFrame - span.startFrame;
      segments.push({
        index,
        sceneId: scene.id,
        sceneIndex,
        filmStartFrame: filmCursor + span.startFrame,
        frameCount,
        headOverlapFrames,
        generatedFrames: snapUpToFrameGrid(frameCount + headOverlapFrames),
        start: segmentStart(scene, index, spanIndex),
        scenePart: { index: spanIndex, count: spans.length },
        characterIds: [...scene.characterIds],
        dialogueLines: clipItems(scene.dialogueLines, span),
        sounds: clipItems(scene.sounds, span),
        cameraMoves: clipItems(scene.cameraMoves, span),
      });
    });
    filmCursor += sceneFrames;
  });
  return segments;
}

function segmentStart(
  scene: Scene,
  segmentIndex: number,
  spanIndex: number,
): SegmentStart {
  if (spanIndex === 0 && scene.startImageId) {
    return "sceneImage";
  }
  return segmentIndex === 0 ? "text" : "previousSegment";
}

function toFrameSpan(item: TimedItem): FrameSpan {
  return {
    startFrame: secondsToFrames(item.startSec),
    endFrame: secondsToFrames(item.endSec),
  };
}

function clipItems<T extends TimedItem>(
  items: readonly T[],
  span: FrameSpan,
): SegmentItem<T>[] {
  return items
    .map((item) => ({ item, frames: toFrameSpan(item) }))
    .filter(
      ({ frames }) =>
        frames.startFrame < span.endFrame && frames.endFrame > span.startFrame,
    )
    .sort((a, b) => a.frames.startFrame - b.frames.startFrame)
    .map(({ item, frames }) => ({
      item,
      startFrame:
        Math.max(frames.startFrame, span.startFrame) - span.startFrame,
      endFrame: Math.min(frames.endFrame, span.endFrame) - span.startFrame,
    }));
}

/** Splits one Scene into frame spans that never cut through a Dialogue Line. */
export function findSegmentBoundaries(scene: Scene): FrameSpan[] {
  const sceneFrames = secondsToFrames(scene.durationSec);
  const dialogueSpans = scene.dialogueLines.map(toFrameSpan);
  const naturalBreaks = collectNaturalBreaks(scene, sceneFrames);
  const isInsideDialogue = (frame: number) =>
    dialogueSpans.some(
      (span) => span.startFrame < frame && frame < span.endFrame,
    );

  const spans: FrameSpan[] = [];
  let cursor = 0;
  while (cursor < sceneFrames) {
    const end = nextBoundary({
      cursor,
      sceneFrames,
      naturalBreaks,
      isInsideDialogue,
    });
    spans.push({ startFrame: cursor, endFrame: end });
    cursor = end;
  }
  return spans;
}

function collectNaturalBreaks(scene: Scene, sceneFrames: number): number[] {
  const frames = [
    ...scene.cameraMoves.flatMap((move) => [
      toFrameSpan(move).startFrame,
      toFrameSpan(move).endFrame,
    ]),
    ...scene.dialogueLines.map((line) => toFrameSpan(line).endFrame),
  ];
  return [...new Set(frames)]
    .filter((frame) => frame > 0 && frame < sceneFrames)
    .sort((a, b) => a - b);
}

interface BoundarySearch {
  cursor: number;
  sceneFrames: number;
  naturalBreaks: readonly number[];
  isInsideDialogue: (frame: number) => boolean;
}

function nextBoundary({
  cursor,
  sceneFrames,
  naturalBreaks,
  isInsideDialogue,
}: BoundarySearch): number {
  const limit = cursor + MAX_SEGMENT_FRAMES;
  if (sceneFrames <= limit) {
    return sceneFrames;
  }
  const natural = naturalBreaks.filter(
    (frame) =>
      frame >= cursor + MIN_PREFERRED_SEGMENT_FRAMES &&
      frame <= limit &&
      !isInsideDialogue(frame),
  );
  const furthestNatural = natural.at(-1);
  if (furthestNatural !== undefined) {
    return furthestNatural;
  }
  return evenSplitBoundary(cursor, sceneFrames, isInsideDialogue);
}

/** Without a natural break, cut where the rest of the Scene splits into equal pieces, moved off any Dialogue Line. */
function evenSplitBoundary(
  cursor: number,
  sceneFrames: number,
  isInsideDialogue: (frame: number) => boolean,
): number {
  const remaining = sceneFrames - cursor;
  const pieces = Math.ceil(remaining / MAX_SEGMENT_FRAMES);
  const preferred = cursor + Math.ceil(remaining / pieces);
  for (let frame = preferred; frame > cursor; frame--) {
    if (!isInsideDialogue(frame)) {
      return frame;
    }
  }
  const limit = cursor + MAX_SEGMENT_FRAMES;
  for (let frame = preferred + 1; frame <= limit; frame++) {
    if (!isInsideDialogue(frame)) {
      return frame;
    }
  }
  return limit;
}
