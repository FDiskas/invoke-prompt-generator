import {
  createCameraMove,
  createDialogueLine,
  createScene,
  createSound,
} from "@/domain/factories";
import {
  addCharacterToScene,
  addScene,
  addTrackItem,
  fitFilmToScenes,
  moveSceneTo,
  moveTrackItem,
  setDialogueSpeaker,
  type TrackItemRef,
  type TrackName,
} from "@/domain/filmEdits";
import {
  addFilmMusic,
  createFilmMusic,
  filmMusicOf,
  filmMusicSnapPoints,
  moveFilmMusic,
} from "@/domain/filmMusic";
import type { Film } from "@/domain/schema";
import {
  snapMoveStart,
  snapOptions,
  snapOptionsFor,
  snapTime,
} from "@/domain/timelineSnap";
import type { Selection } from "@/state/appStore";

export type DragPayload =
  | { kind: "newScene" }
  | { kind: "existingScene"; sceneId: string }
  | { kind: "newItem"; track: TrackName }
  | { kind: "character"; characterId: string }
  | { kind: "existingItem"; sceneId: string; track: TrackName; itemId: string }
  | { kind: "newFilmMusic" }
  | { kind: "existingFilmMusic"; itemId: string };

export type DropTarget =
  | {
      kind: "sceneTrack";
      sceneId: string;
      track: TrackName;
      /** Set on a Dialogue row: the Character who speaks lines dropped there. */
      speakerId?: string;
    }
  | { kind: "sceneCharacters"; sceneId: string }
  | { kind: "filmMusic" }
  | { kind: "timelineEnd" };

export interface DropPosition {
  /** Seconds from the start of the target Scene where the dragged element's left edge landed. */
  atSec: number;
  /** Seconds from the start of the target Scene where the pointer was released. */
  pointerSec: number;
  /** Horizontal movement of the drag, in seconds. */
  deltaSec: number;
  /** Current Timeline zoom; sets how far snapping reaches. */
  pixelsPerSecond: number;
}

export interface DropResult {
  film: Film;
  selection?: Selection;
}

interface AddedItem {
  film: Film;
  itemId: string;
}

interface NewItemPlacement {
  sceneId: string;
  track: TrackName;
  atSec: number;
  speakerId?: string;
}

function addNewItem(
  film: Film,
  { sceneId, track, atSec, speakerId }: NewItemPlacement,
): AddedItem | undefined {
  switch (track) {
    case "sounds": {
      const item = createSound(atSec);
      return {
        film: addTrackItem(film, sceneId, "sounds", item),
        itemId: item.id,
      };
    }
    case "cameraMoves": {
      const item = createCameraMove(atSec);
      return {
        film: addTrackItem(film, sceneId, "cameraMoves", item),
        itemId: item.id,
      };
    }
    case "dialogueLines": {
      const speaker =
        film.characters.find((character) => character.id === speakerId) ??
        film.characters[0];
      if (!speaker) {
        return undefined;
      }
      const item = createDialogueLine(speaker, atSec);
      const withSpeaker = addCharacterToScene(film, sceneId, speaker.id);
      return {
        film: addTrackItem(withSpeaker, sceneId, "dialogueLines", item),
        itemId: item.id,
      };
    }
  }
}

function dropNewItem(film: Film, placement: NewItemPlacement): DropResult {
  const added = addNewItem(film, placement);
  const wasPlaced = added?.film.scenes.some((scene) =>
    scene[placement.track].some((item) => item.id === added.itemId),
  );
  const { track, sceneId } = placement;
  return added && wasPlaced
    ? {
        film: added.film,
        selection: { kind: track, sceneId, itemId: added.itemId },
      }
    : { film };
}

function sceneIdOf(target: DropTarget): string | undefined {
  return "sceneId" in target ? target.sceneId : undefined;
}

/** Film music goes only on the Music row; `atSec` there counts from the Film start. */
function dropFilmMusic(
  film: Film,
  { payload, target, position }: Drop,
): DropResult {
  if (target.kind !== "filmMusic") {
    return { film };
  }
  if (payload.kind === "existingFilmMusic") {
    const startSec = snappedFilmMusicStart(film, payload.itemId, position);
    return {
      film:
        startSec === undefined
          ? film
          : moveFilmMusic(film, payload.itemId, startSec),
    };
  }
  const atSec = snapTime(
    Math.max(0, position.atSec),
    snapOptionsFor(filmMusicSnapPoints(film), position.pixelsPerSecond),
  );
  const added = addFilmMusic(film, createFilmMusic(film, atSec));
  return added
    ? {
        film: added.film,
        selection: { kind: "filmMusic", itemId: added.itemId },
      }
    : { film };
}

/**
 * Where a Scene dropped on the Timeline goes: before the target Scene when the pointer is on its
 * first half, after it on its second half, and at the end when there is no target Scene.
 */
function sceneDropIndex(
  film: Film,
  targetSceneId: string | undefined,
  pointerSec: number,
): number {
  const index = film.scenes.findIndex(
    (candidate) => candidate.id === targetSceneId,
  );
  const target = film.scenes[index];
  if (!target) {
    return film.scenes.length;
  }
  return pointerSec < target.durationSec / 2 ? index : index + 1;
}

export interface Drop {
  payload: DragPayload;
  target: DropTarget;
  position: DropPosition;
}

/** What happens to the Film when a dragged element is dropped. */
export function applyDrop(
  film: Film,
  { payload, target, position }: Drop,
  newSceneTitle: string,
): DropResult {
  if (payload.kind === "newFilmMusic" || payload.kind === "existingFilmMusic") {
    return dropFilmMusic(film, { payload, target, position });
  }
  const sceneId = sceneIdOf(target);
  const scene = film.scenes.find((candidate) => candidate.id === sceneId);
  const atSec = scene
    ? snapTime(
        Math.max(0, position.atSec),
        snapOptions(scene, position.pixelsPerSecond),
      )
    : 0;

  if (payload.kind === "newScene") {
    const scene = createScene(newSceneTitle);
    const index = sceneDropIndex(film, sceneId, position.pointerSec);
    return {
      film: fitFilmToScenes(addScene(film, scene, index)),
      selection: { kind: "scene", sceneId: scene.id },
    };
  }
  if (payload.kind === "existingScene") {
    const index = sceneDropIndex(film, sceneId, position.pointerSec);
    return {
      film: moveSceneTo(film, payload.sceneId, index),
      selection: { kind: "scene", sceneId: payload.sceneId },
    };
  }
  if (!sceneId) {
    return { film };
  }
  const speakerId =
    target.kind === "sceneTrack" && target.track === "dialogueLines"
      ? target.speakerId
      : undefined;
  if (payload.kind === "existingItem") {
    if (payload.sceneId !== sceneId) {
      return { film };
    }
    const startSec = snappedItemStart(film, payload, position);
    const moved =
      startSec === undefined ? film : moveTrackItem(film, payload, startSec);
    return {
      film:
        payload.track === "dialogueLines" && speakerId
          ? setDialogueSpeaker(moved, payload, speakerId)
          : moved,
    };
  }
  if (payload.kind === "character") {
    if (target.kind === "sceneTrack" && target.track === "dialogueLines") {
      return dropNewItem(film, {
        sceneId,
        track: "dialogueLines",
        atSec,
        speakerId: payload.characterId,
      });
    }
    return { film: addCharacterToScene(film, sceneId, payload.characterId) };
  }
  return dropNewItem(film, {
    sceneId,
    track: payload.track,
    atSec,
    speakerId,
  });
}

/** Where a dragged Timeline item would start after snapping, or undefined if it is gone. */
export function snappedItemStart(
  film: Film,
  ref: TrackItemRef,
  position: Pick<DropPosition, "deltaSec" | "pixelsPerSecond">,
): number | undefined {
  const scene = film.scenes.find((candidate) => candidate.id === ref.sceneId);
  const item = scene?.[ref.track].find(
    (candidate) => candidate.id === ref.itemId,
  );
  if (!scene || !item) {
    return undefined;
  }
  return snapMoveStart(
    item.startSec + position.deltaSec,
    item.endSec - item.startSec,
    snapOptions(scene, position.pixelsPerSecond, item.id),
  );
}

/** Where dragged Film music would start after snapping, or undefined if it is gone. */
export function snappedFilmMusicStart(
  film: Film,
  itemId: string,
  position: Pick<DropPosition, "deltaSec" | "pixelsPerSecond">,
): number | undefined {
  const item = filmMusicOf(film).find((candidate) => candidate.id === itemId);
  if (!item) {
    return undefined;
  }
  return snapMoveStart(
    item.startSec + position.deltaSec,
    item.endSec - item.startSec,
    snapOptionsFor(filmMusicSnapPoints(film, itemId), position.pixelsPerSecond),
  );
}
