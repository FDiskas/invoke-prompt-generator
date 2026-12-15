import { filmMusicInClip } from "./filmMusic";
import { sceneStyle } from "./filmStyle";
import type {
  CameraAmplitude,
  CameraSpeed,
  Character,
  ContinuityMode,
  DialogueLine,
  Film,
  Scene,
  SoundKind,
} from "./schema";
import type { ScenePart, Segment, SegmentItem } from "./segmentation";
import { framesToSeconds, secondsToFrames } from "./timing";

/** Everything a Segment Prompt is written from, in plain values. */
export interface SegmentContext {
  segmentIndex: number;
  /** Present only when the Scene has a Style, so Segments without one keep their fingerprint. */
  style?: string;
  sceneTitle: string;
  /** What happens in the whole Scene: the backbone of every Segment Prompt of the Scene. */
  sceneDescription: string;
  scenePart: ScenePart;
  /** Where this Segment sits inside its Scene, in Scene seconds. */
  sceneStartSec: number;
  sceneEndSec: number;
  sceneDurationSec: number;
  durationSec: number;
  start: Segment["start"];
  continuityMode: ContinuityMode;
  /** True for every Segment after the first: a previous clip exists. */
  hasPreviousClip: boolean;
  characters: {
    name: string;
    appearance: string;
    voice: string;
    hasReferenceImage: boolean;
    /** A voice only: H3 never shows it, and its lines are voiceovers. */
    offScreen: boolean;
  }[];
  cameraMoves: {
    fromSec: number;
    toSec: number;
    shotType: string;
    movement: string;
    amplitude: CameraAmplitude;
    speed: CameraSpeed;
  }[];
  dialogueLines: {
    fromSec: number;
    toSec: number;
    speaker: string;
    addressee?: string;
    language: string;
    tone: string;
    text: string;
    voiceover: boolean;
  }[];
  sounds: {
    fromSec: number;
    toSec: number;
    description: string;
    kind: SoundKind;
  }[];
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

  const style = sceneStyle(film, scene);
  const sceneStartFrame = film.scenes
    .slice(0, segment.sceneIndex)
    .reduce((sum, earlier) => sum + secondsToFrames(earlier.durationSec), 0);
  const sceneStartSec = framesToSeconds(
    segment.filmStartFrame - sceneStartFrame,
  );

  return {
    segmentIndex: segment.index,
    ...(style ? { style } : {}),
    sceneTitle: scene.title,
    sceneDescription: scene.description,
    scenePart: segment.scenePart,
    sceneStartSec: roundSeconds(sceneStartSec),
    sceneEndSec: roundSeconds(
      sceneStartSec + framesToSeconds(segment.frameCount),
    ),
    sceneDurationSec: scene.durationSec,
    durationSec: roundSeconds(
      framesToSeconds(segment.frameCount + segment.headOverlapFrames),
    ),
    start: segment.start,
    continuityMode: film.continuityMode,
    hasPreviousClip: segment.index > 0,
    characters: presentCharacters(film, segment).map(
      ({ name, appearance, voice, referenceImageId, offScreen = false }) => ({
        name,
        appearance,
        voice,
        hasReferenceImage: Boolean(referenceImageId) && !offScreen,
        offScreen,
      }),
    ),
    cameraMoves: segment.cameraMoves.map((clipped) => ({
      ...timing(clipped),
      shotType: clipped.item.shotType,
      movement: clipped.item.movement,
      amplitude: clipped.item.amplitude ?? "normal",
      speed: clipped.item.speed ?? "normal",
    })),
    dialogueLines: segment.dialogueLines.map((clipped) => ({
      ...timing(clipped),
      speaker: characterName(clipped.item.speakerId) ?? "Someone",
      addressee: characterName(clipped.item.addresseeId),
      language: languageName(clipped.item.language),
      tone: clipped.item.tone,
      text: clipped.item.text,
      voiceover: isVoiceover(film, clipped.item),
    })),
    sounds: [
      ...segment.sounds.map((clipped) => ({
        ...timing(clipped),
        description: clipped.item.description,
        kind: clipped.item.kind ?? "ambient",
      })),
      ...filmMusicInClip(film, clipSeconds(segment)).map((music) => ({
        fromSec: roundSeconds(music.fromSec),
        toSec: roundSeconds(music.toSec),
        description: music.description,
        kind: "music" as const,
      })),
    ],
  };
}

/** Film time the generated clip covers, including the overlap with the previous clip. */
function clipSeconds(segment: Segment): { startSec: number; endSec: number } {
  return {
    startSec: framesToSeconds(
      segment.filmStartFrame - segment.headOverlapFrames,
    ),
    endSec: framesToSeconds(segment.filmStartFrame + segment.frameCount),
  };
}

export function presentCharacters(film: Film, segment: Segment): Character[] {
  return film.characters.filter((character) =>
    segment.characterIds.includes(character.id),
  );
}

/** The present Characters H3 shows: voice-only Characters bring no image and no LoRA. */
export function shownCharacters(film: Film, segment: Segment): Character[] {
  return presentCharacters(film, segment).filter(
    (character) => !character.offScreen,
  );
}

/** A line is a voiceover when the user says so, or when a voice-only Character speaks it. */
export function isVoiceover(film: Film, line: DialogueLine): boolean {
  return Boolean(line.voiceover) || speakerIsVoiceOnly(film, line);
}

export function speakerIsVoiceOnly(film: Film, line: DialogueLine): boolean {
  return film.characters.some(
    (character) => character.id === line.speakerId && character.offScreen,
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
