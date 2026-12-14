import { newId } from "./factories";
import {
  addCharacterToScene,
  addTrackItem,
  type TrackItems,
  type TrackName,
} from "./filmEdits";
import { addFilmMusic, filmMusicOf } from "./filmMusic";
import type { Film, FilmMusic } from "./schema";

/** Points at one Timeline item: on a Scene track, or Film music. */
export type ItemRef =
  | { track: TrackName; sceneId: string; itemId: string }
  | { track: "filmMusic"; itemId: string };

/** A Timeline item kept for pasting. */
export type CopiedItem =
  | { track: TrackName; item: TrackItems[TrackName] }
  | { track: "filmMusic"; item: FilmMusic };

export interface PlacedCopy {
  film: Film;
  ref: ItemRef;
}

export function copyItem(film: Film, ref: ItemRef): CopiedItem | undefined {
  if (ref.track === "filmMusic") {
    const item = filmMusicOf(film).find((music) => music.id === ref.itemId);
    return item && { track: "filmMusic", item };
  }
  const item = film.scenes
    .find((scene) => scene.id === ref.sceneId)
    ?.[ref.track].find((candidate) => candidate.id === ref.itemId);
  return item && { track: ref.track, item };
}

function shifted<T extends { startSec: number; endSec: number }>(
  item: T,
  startSec: number,
): T {
  return {
    ...item,
    id: newId(),
    startSec,
    endSec: startSec + (item.endSec - item.startSec),
  };
}

/** Film music copy right after the original, or on top of it when the Film ends there. */
function placeFilmMusicCopy(
  film: Film,
  item: FilmMusic,
): PlacedCopy | undefined {
  const added =
    addFilmMusic(film, shifted(item, item.endSec)) ??
    addFilmMusic(film, shifted(item, item.startSec));
  return (
    added && {
      film: added.film,
      ref: { track: "filmMusic", itemId: added.itemId },
    }
  );
}

interface SceneCopy {
  sceneId: string;
  track: TrackName;
  item: TrackItems[TrackName];
}

function placeSceneCopy(
  film: Film,
  { sceneId, track, item }: SceneCopy,
): PlacedCopy | undefined {
  const withSpeaker =
    "speakerId" in item
      ? addCharacterToScene(film, sceneId, item.speakerId)
      : film;
  const placed = addTrackItem(withSpeaker, sceneId, track, item);
  const wasPlaced = placed.scenes.some(
    (scene) =>
      scene.id === sceneId &&
      scene[track].some((candidate) => candidate.id === item.id),
  );
  return wasPlaced
    ? { film: placed, ref: { track, sceneId, itemId: item.id } }
    : undefined;
}

/** A copy of the item right after it, on the same track; undefined when there is no room. */
export function duplicateItem(
  film: Film,
  ref: ItemRef,
): PlacedCopy | undefined {
  const copied = copyItem(film, ref);
  if (copied?.track === "filmMusic") {
    return placeFilmMusicCopy(film, copied.item);
  }
  if (!copied || ref.track === "filmMusic") {
    return undefined;
  }
  return placeSceneCopy(film, {
    sceneId: ref.sceneId,
    track: copied.track,
    item: shifted(copied.item, copied.item.endSec),
  });
}

/**
 * Pastes a copied item. Scene items go to `sceneId` at the same time from the Scene start
 * (or the nearest free gap); Film music goes right after the original.
 */
export function pasteItem(
  film: Film,
  copied: CopiedItem,
  sceneId: string | undefined,
): PlacedCopy | undefined {
  if (copied.track === "filmMusic") {
    return placeFilmMusicCopy(film, copied.item);
  }
  return sceneId
    ? placeSceneCopy(film, {
        sceneId,
        track: copied.track,
        item: shifted(copied.item, copied.item.startSec),
      })
    : undefined;
}
