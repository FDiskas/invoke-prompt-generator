import type { DialogueLine, Film, Scene, TimedItem } from "./schema";
import { MAX_DIALOGUE_SECONDS, secondsToFrames } from "./timing";

export type ValidationIssue =
  | { code: "noScenes" }
  | { code: "durationMismatch"; scenesSec: number; filmSec: number }
  | { code: "dialogueOverlap"; sceneId: string; itemId: string }
  | { code: "cameraOverlap"; sceneId: string; itemId: string }
  | { code: "dialogueTooLong"; sceneId: string; itemId: string }
  | { code: "dialogueEmpty"; sceneId: string; itemId: string }
  | { code: "unknownSpeaker"; sceneId: string; itemId: string }
  | { code: "itemOutsideScene"; sceneId: string; itemId: string }
  | { code: "referenceModeNeedsReference" };

export function totalSceneSeconds(film: Film): number {
  return film.scenes.reduce((sum, scene) => sum + scene.durationSec, 0);
}

export function validateFilm(film: Film): ValidationIssue[] {
  if (film.scenes.length === 0) {
    return [{ code: "noScenes" }];
  }
  return [
    ...validateDuration(film),
    ...film.scenes.flatMap((scene) => validateScene(film, scene)),
    ...validateReferenceMode(film),
  ];
}

function validateDuration(film: Film): ValidationIssue[] {
  const scenesSec = totalSceneSeconds(film);
  const sameFrameCount =
    secondsToFrames(scenesSec) === secondsToFrames(film.durationSec);
  return sameFrameCount
    ? []
    : [{ code: "durationMismatch", scenesSec, filmSec: film.durationSec }];
}

function validateScene(film: Film, scene: Scene): ValidationIssue[] {
  const characterIds = new Set(
    film.characters.map((character) => character.id),
  );
  const timedItems: TimedItem[] = [
    ...scene.dialogueLines,
    ...scene.sounds,
    ...scene.cameraMoves,
  ];
  return [
    ...timedItems
      .filter((item) => !isInsideScene(item, scene))
      .map((item) => ({
        code: "itemOutsideScene" as const,
        sceneId: scene.id,
        itemId: item.id,
      })),
    ...scene.dialogueLines.flatMap((line) =>
      validateDialogueLine(scene.id, line, characterIds),
    ),
    ...findOverlapping(scene.dialogueLines).map((line) => ({
      code: "dialogueOverlap" as const,
      sceneId: scene.id,
      itemId: line.id,
    })),
    ...findOverlapping(scene.cameraMoves).map((move) => ({
      code: "cameraOverlap" as const,
      sceneId: scene.id,
      itemId: move.id,
    })),
  ];
}

function isInsideScene(item: TimedItem, scene: Scene): boolean {
  return (
    item.startSec >= 0 &&
    item.endSec <= scene.durationSec &&
    item.endSec > item.startSec
  );
}

function validateDialogueLine(
  sceneId: string,
  line: DialogueLine,
  characterIds: ReadonlySet<string>,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (line.endSec - line.startSec > MAX_DIALOGUE_SECONDS) {
    issues.push({ code: "dialogueTooLong", sceneId, itemId: line.id });
  }
  if (line.text.trim() === "") {
    issues.push({ code: "dialogueEmpty", sceneId, itemId: line.id });
  }
  if (!characterIds.has(line.speakerId)) {
    issues.push({ code: "unknownSpeaker", sceneId, itemId: line.id });
  }
  return issues;
}

/** Returns every item that starts before the previous item (in time order) has ended. */
export function findOverlapping<T extends TimedItem>(items: readonly T[]): T[] {
  const sorted = [...items].sort((a, b) => a.startSec - b.startSec);
  return sorted.filter((item, index) => {
    const previous = sorted[index - 1];
    return previous !== undefined && item.startSec < previous.endSec;
  });
}

function validateReferenceMode(film: Film): ValidationIssue[] {
  if (film.continuityMode !== "reference") {
    return [];
  }
  const firstScene = film.scenes[0];
  if (!firstScene) {
    return [];
  }
  const characterHasImage = firstScene.characterIds.some((characterId) =>
    film.characters.some(
      (character) =>
        character.id === characterId &&
        character.referenceImageId &&
        !character.offScreen,
    ),
  );
  return firstScene.startImageId || characterHasImage
    ? []
    : [{ code: "referenceModeNeedsReference" }];
}

/** Advice that does not block the export. */
export type FilmNotice = { code: "characterImagesUnused"; names: string[] };

/**
 * In frame chain mode H3 never sees the Character images, so Characters that have one and appear in
 * a Scene keep their look only through the appearance text and Character LoRAs.
 */
export function filmNotices(film: Film): FilmNotice[] {
  if (film.continuityMode !== "frameChain") {
    return [];
  }
  const inScenes = new Set(film.scenes.flatMap((scene) => scene.characterIds));
  const names = film.characters
    .filter(
      (character) =>
        character.referenceImageId &&
        !character.offScreen &&
        inScenes.has(character.id),
    )
    .map((character) => character.name);
  return names.length > 0 ? [{ code: "characterImagesUnused", names }] : [];
}
