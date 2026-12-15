import type {
  CameraMove,
  DialogueLine,
  Film,
  Scene,
  Sound,
  TimedItem,
} from "./schema";
import {
  type ClipJoin,
  joinOverlapFrames,
  SEAMLESS_JOIN,
  sceneJoin,
} from "./sceneTransition";
import {
  MAX_GENERATED_FRAMES,
  MAX_SEGMENT_FRAMES,
  secondsToFrames,
  snapUpToFrameGrid,
} from "./timing";

const MIN_PREFERRED_SEGMENT_FRAMES = 24;
/** A natural break farther than this from the even split would leave a lopsided tail Segment. */
const NATURAL_BREAK_TOLERANCE_FRAMES = 48;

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
  /** How the clip joins the previous Segment's clip; undefined for the Film's first Segment. */
  join?: ClipJoin;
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
    const firstJoin = sceneIndex === 0 ? undefined : sceneJoin(scene);
    const spans = findSegmentBoundaries(scene, firstSpanMaxFrames(firstJoin));
    spans.forEach((span, spanIndex) => {
      const index = segments.length;
      const join = spanIndex === 0 ? firstJoin : SEAMLESS_JOIN;
      const headOverlapFrames = join ? joinOverlapFrames(join) : 0;
      const frameCount = span.endFrame - span.startFrame;
      segments.push({
        index,
        sceneId: scene.id,
        sceneIndex,
        filmStartFrame: filmCursor + span.startFrame,
        frameCount,
        ...(join ? { join } : {}),
        headOverlapFrames,
        generatedFrames: snapUpToFrameGrid(frameCount + headOverlapFrames),
        start: segmentStart(scene, spanIndex, join),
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

/** A long crossfade into a Scene leaves less of H3's frame budget for the Scene's first Segment. */
function firstSpanMaxFrames(join: ClipJoin | undefined): number {
  const overlap = join ? joinOverlapFrames(join) : 0;
  return Math.min(MAX_SEGMENT_FRAMES, MAX_GENERATED_FRAMES - overlap);
}

/**
 * Where a Segment's first frame comes from. A Segment with no join opens the Film; a cut into a
 * Scene must look like a cut, so neither starts from the previous clip's last frame.
 */
function segmentStart(
  scene: Scene,
  spanIndex: number,
  join: ClipJoin | undefined,
): SegmentStart {
  if (spanIndex === 0 && scene.startImageId) {
    return "sceneImage";
  }
  return join && join.transition !== "cut" ? "previousSegment" : "text";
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

/**
 * Splits one Scene into frame spans that never cut through a Dialogue Line. The first span may be
 * shorter than the others, to leave room for the crossfade head of the Scene's transition.
 */
export function findSegmentBoundaries(
  scene: Scene,
  firstSpanMaxFrames = MAX_SEGMENT_FRAMES,
): FrameSpan[] {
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
      maxFrames: cursor === 0 ? firstSpanMaxFrames : MAX_SEGMENT_FRAMES,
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
  /** Longest span that may start at `cursor`. */
  maxFrames: number;
  sceneFrames: number;
  naturalBreaks: readonly number[];
  isInsideDialogue: (frame: number) => boolean;
}

function nextBoundary(search: BoundarySearch): number {
  const { cursor, maxFrames, sceneFrames, naturalBreaks, isInsideDialogue } =
    search;
  const limit = cursor + maxFrames;
  if (sceneFrames <= limit) {
    return sceneFrames;
  }
  const natural = naturalBreaks.filter(
    (frame) =>
      frame >= cursor + MIN_PREFERRED_SEGMENT_FRAMES &&
      frame <= limit &&
      !isInsideDialogue(frame),
  );
  const preferred =
    cursor + Math.ceil((sceneFrames - cursor) / Math.ceil((sceneFrames - cursor) / maxFrames));
  const nearestNatural = natural.reduce<number | undefined>(
    (best, frame) =>
      best === undefined ||
      Math.abs(frame - preferred) < Math.abs(best - preferred)
        ? frame
        : best,
    undefined,
  );
  if (
    nearestNatural !== undefined &&
    Math.abs(nearestNatural - preferred) <= NATURAL_BREAK_TOLERANCE_FRAMES
  ) {
    return nearestNatural;
  }
  return evenSplitBoundary(search);
}

/** Without a natural break, cut where the rest of the Scene splits into equal pieces, moved off any Dialogue Line. */
function evenSplitBoundary({
  cursor,
  maxFrames,
  sceneFrames,
  isInsideDialogue,
}: BoundarySearch): number {
  const remaining = sceneFrames - cursor;
  const pieces = Math.ceil(remaining / MAX_SEGMENT_FRAMES);
  const limit = cursor + maxFrames;
  const preferred = Math.min(limit, cursor + Math.ceil(remaining / pieces));
  for (let frame = preferred; frame > cursor; frame--) {
    if (!isInsideDialogue(frame)) {
      return frame;
    }
  }
  for (let frame = preferred + 1; frame <= limit; frame++) {
    if (!isInsideDialogue(frame)) {
      return frame;
    }
  }
  return limit;
}
