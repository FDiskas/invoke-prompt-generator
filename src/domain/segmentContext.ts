import type { Character, Film, Scene } from "./schema";
import type { Segment, SegmentItem } from "./segmentation";
import { framesToSeconds } from "./timing";

/** Everything a Segment Prompt is written from, in plain values. */
export interface SegmentContext {
  segmentIndex: number;
  sceneTitle: string;
  sceneDescription: string;
  durationSec: number;
  start: Segment["start"];
  characters: { name: string; appearance: string; voice: string }[];
  cameraMoves: {
    fromSec: number;
    toSec: number;
    shotType: string;
    movement: string;
  }[];
  dialogueLines: {
    fromSec: number;
    toSec: number;
    speaker: string;
    addressee?: string;
    language: string;
    tone: string;
    text: string;
  }[];
  sounds: { fromSec: number; toSec: number; description: string }[];
}

const SECONDS_PRECISION = 10;

function roundSeconds(seconds: number): number {
  return Math.round(seconds * SECONDS_PRECISION) / SECONDS_PRECISION;
}

export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function buildSegmentContext(
  film: Film,
  segment: Segment,
): SegmentContext {
  const scene = findScene(film, segment.sceneId);
  const characterName = (characterId: string | undefined) =>
    film.characters.find((character) => character.id === characterId)?.name;
  const timing = (
    clipped: Pick<SegmentItem<never>, "startFrame" | "endFrame">,
  ) => ({
    fromSec: roundSeconds(
      framesToSeconds(clipped.startFrame + segment.headOverlapFrames),
    ),
    toSec: roundSeconds(
      framesToSeconds(clipped.endFrame + segment.headOverlapFrames),
    ),
  });

  return {
    segmentIndex: segment.index,
    sceneTitle: scene.title,
    sceneDescription: scene.description,
    durationSec: roundSeconds(
      framesToSeconds(segment.frameCount + segment.headOverlapFrames),
    ),
    start: segment.start,
    characters: presentCharacters(film, segment).map(
      ({ name, appearance, voice }) => ({ name, appearance, voice }),
    ),
    cameraMoves: segment.cameraMoves.map((clipped) => ({
      ...timing(clipped),
      shotType: clipped.item.shotType,
      movement: clipped.item.movement,
    })),
    dialogueLines: segment.dialogueLines.map((clipped) => ({
      ...timing(clipped),
      speaker: characterName(clipped.item.speakerId) ?? "Someone",
      addressee: characterName(clipped.item.addresseeId),
      language: languageName(clipped.item.language),
      tone: clipped.item.tone,
      text: clipped.item.text,
    })),
    sounds: segment.sounds.map((clipped) => ({
      ...timing(clipped),
      description: clipped.item.description,
    })),
  };
}

export function presentCharacters(film: Film, segment: Segment): Character[] {
  return film.characters.filter((character) =>
    segment.characterIds.includes(character.id),
  );
}

export function findScene(film: Film, sceneId: string): Scene {
  const scene = film.scenes.find((candidate) => candidate.id === sceneId);
  if (!scene) {
    throw new Error(`Scene ${sceneId} is not in film ${film.id}`);
  }
  return scene;
}

/** Stable hash of a Segment's content; a change marks its Segment Prompt as stale. */
export function segmentFingerprint(context: SegmentContext): string {
  const FNV_OFFSET = 0x811c9dc5;
  const FNV_PRIME = 0x01000193;
  const text = JSON.stringify(context);
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return (hash >>> 0).toString(16);
}
