import { mentionedNames, renameMentions } from "./characterMentions";
import { estimateDialogueSeconds, splitTextInHalf } from "./dialogue";
import { newId } from "./factories";
import {
  MIN_ITEM_SECONDS,
  maxEndSec,
  placeMovedSpan,
  placeNewSpan,
} from "./trackPlacement";
import type {
  CameraMove,
  Character,
  DialogueLine,
  Film,
  Scene,
  Sound,
  TimedItem,
} from "./schema";
import { totalSceneSeconds } from "./validation";

export interface TrackItems {
  dialogueLines: DialogueLine;
  sounds: Sound;
  cameraMoves: CameraMove;
}
export type TrackName = keyof TrackItems;

export interface TrackItemRef {
  sceneId: string;
  track: TrackName;
  itemId: string;
}

function mapScene(
  film: Film,
  sceneId: string,
  change: (scene: Scene) => Scene,
): Film {
  return {
    ...film,
    scenes: film.scenes.map((scene) =>
      scene.id === sceneId ? change(scene) : scene,
    ),
  };
}

export function addScene(
  film: Film,
  scene: Scene,
  atIndex = film.scenes.length,
): Film {
  const scenes = [...film.scenes];
  scenes.splice(atIndex, 0, scene);
  return { ...film, scenes };
}

export function updateScene(
  film: Film,
  sceneId: string,
  change: Partial<Scene>,
): Film {
  return mapScene(film, sceneId, (scene) => ({ ...scene, ...change }));
}

export function removeScene(film: Film, sceneId: string): Film {
  return {
    ...film,
    scenes: film.scenes.filter((scene) => scene.id !== sceneId),
  };
}

export function moveScene(film: Film, sceneId: string, offset: number): Film {
  const from = film.scenes.findIndex((scene) => scene.id === sceneId);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= film.scenes.length) {
    return film;
  }
  const scenes = [...film.scenes];
  const [moved] = scenes.splice(from, 1);
  if (moved) {
    scenes.splice(to, 0, moved);
  }
  return { ...film, scenes };
}

/**
 * Moves a Scene to `toIndex` of the Scene list as it is before the move: 0 puts it first, the
 * Scene count puts it last. Its own index or the one after it changes nothing.
 */
export function moveSceneTo(
  film: Film,
  sceneId: string,
  toIndex: number,
): Film {
  const from = film.scenes.findIndex((scene) => scene.id === sceneId);
  const to = Math.min(Math.max(toIndex, 0), film.scenes.length);
  if (from < 0 || to === from || to === from + 1) {
    return film;
  }
  const scenes = [...film.scenes];
  const [moved] = scenes.splice(from, 1);
  if (moved) {
    scenes.splice(to > from ? to - 1 : to, 0, moved);
  }
  return { ...film, scenes };
}

export const MIN_SCENE_SECONDS = 1;
const HUNDREDTHS = 100;

/**
 * Keeps the Film in step with its Scenes: the Film lasts as long as its Scenes, every Timeline item
 * ends inside its Scene, and Film music ends inside the Film. An item that would start too close
 * to the end to keep its minimum length is dropped.
 */
export function fitFilmToScenes(film: Film): Film {
  const total = totalSceneSeconds(film);
  if (total <= 0) {
    return film;
  }
  return {
    ...film,
    durationSec: Math.round(total * HUNDREDTHS) / HUNDREDTHS,
    scenes: film.scenes.map(fitItemsToScene),
    ...(film.music ? { music: endingBy(film.music, total) } : {}),
  };
}

function fitItemsToScene(scene: Scene): Scene {
  const end = scene.durationSec;
  const dialogueLines = endingBy(scene.dialogueLines, end);
  const sounds = endingBy(scene.sounds, end);
  const cameraMoves = endingBy(scene.cameraMoves, end);
  const unchanged =
    dialogueLines === scene.dialogueLines &&
    sounds === scene.sounds &&
    cameraMoves === scene.cameraMoves;
  return unchanged ? scene : { ...scene, dialogueLines, sounds, cameraMoves };
}

/** Items shortened to end by `endSec`; the same array when every item already does. */
function endingBy<T extends TimedItem>(items: T[], endSec: number): T[] {
  if (items.every((item) => item.endSec <= endSec)) {
    return items;
  }
  return items
    .filter((item) => item.startSec <= endSec - MIN_ITEM_SECONDS)
    .map((item) => (item.endSec > endSec ? { ...item, endSec } : item));
}

export function addCharacterToScene(
  film: Film,
  sceneId: string,
  characterId: string,
): Film {
  return mapScene(film, sceneId, (scene) =>
    scene.characterIds.includes(characterId)
      ? scene
      : { ...scene, characterIds: [...scene.characterIds, characterId] },
  );
}

export function removeCharacterFromScene(
  film: Film,
  sceneId: string,
  characterId: string,
): Film {
  return mapScene(film, sceneId, (scene) => ({
    ...scene,
    characterIds: scene.characterIds.filter((id) => id !== characterId),
  }));
}

export function addTrackItem<T extends TrackName>(
  film: Film,
  sceneId: string,
  track: T,
  item: TrackItems[T],
): Film {
  return mapScene(film, sceneId, (scene) => {
    const span = placeNewSpan(scene, track, {
      startSec: item.startSec,
      lengthSec: item.endSec - item.startSec,
    });
    return span
      ? { ...scene, [track]: [...scene[track], { ...item, ...span }] }
      : scene;
  });
}

export function updateTrackItem<T extends TrackName>(
  film: Film,
  sceneId: string,
  track: T,
  itemId: string,
  change: Partial<TrackItems[T]>,
): Film {
  return mapScene(film, sceneId, (scene) => ({
    ...scene,
    [track]: (scene[track] as TrackItems[T][]).map((item) =>
      item.id === itemId ? { ...item, ...change } : item,
    ),
  }));
}

export function removeTrackItem(
  film: Film,
  sceneId: string,
  track: TrackName,
  itemId: string,
): Film {
  return mapScene(film, sceneId, (scene) => ({
    ...scene,
    [track]: (scene[track] as { id: string }[]).filter(
      (item) => item.id !== itemId,
    ),
  }));
}

function findTrackItem(film: Film, ref: TrackItemRef) {
  const scene = film.scenes.find((candidate) => candidate.id === ref.sceneId);
  const item = scene?.[ref.track].find(
    (candidate) => candidate.id === ref.itemId,
  );
  return scene && item ? { scene, item } : undefined;
}

/** Moves an item to `startSec`, keeping its length; a move onto an occupied spot changes nothing. */
export function moveTrackItem(
  film: Film,
  ref: TrackItemRef,
  startSec: number,
): Film {
  const found = findTrackItem(film, ref);
  if (!found) {
    return film;
  }
  const span = placeMovedSpan(found.scene, ref.track, {
    startSec,
    lengthSec: found.item.endSec - found.item.startSec,
    itemId: ref.itemId,
  });
  return span
    ? updateTrackItem(film, ref.sceneId, ref.track, ref.itemId, span)
    : film;
}

/** Moves the end of an item, keeping a minimum length, inside the Scene and before the next exclusive item. */
export function resizeTrackItem(
  film: Film,
  ref: TrackItemRef,
  endSec: number,
): Film {
  const found = findTrackItem(film, ref);
  if (!found) {
    return film;
  }
  const { scene, item } = found;
  const clampedEnd = Math.min(
    Math.max(item.startSec + MIN_ITEM_SECONDS, endSec),
    maxEndSec(scene, ref.track, item),
  );
  return updateTrackItem(film, ref.sceneId, ref.track, ref.itemId, {
    endSec: clampedEnd,
  });
}

/** Changes the text of a Dialogue Line and sets its length from the new text. */
export function setDialogueText(
  film: Film,
  sceneId: string,
  line: DialogueLine,
  text: string,
): Film {
  return updateTrackItem(film, sceneId, "dialogueLines", line.id, {
    text,
    endSec: line.startSec + estimateDialogueSeconds(text),
  });
}

/** Gives a Dialogue Line to another speaker and puts that speaker in the Scene. */
export function setDialogueSpeaker(
  film: Film,
  line: Omit<TrackItemRef, "track">,
  speakerId: string,
): Film {
  const scene = film.scenes.find((candidate) => candidate.id === line.sceneId);
  const current = scene?.dialogueLines.find(
    (candidate) => candidate.id === line.itemId,
  );
  if (!current || current.speakerId === speakerId) {
    return film;
  }
  const addresseeId =
    current.addresseeId === speakerId ? undefined : current.addresseeId;
  const withLine = updateTrackItem(
    film,
    line.sceneId,
    "dialogueLines",
    line.itemId,
    { speakerId, addresseeId },
  );
  return addCharacterToScene(withLine, line.sceneId, speakerId);
}

/** Splits a Dialogue Line into two lines that follow each other. */
export function splitDialogueLine(
  film: Film,
  sceneId: string,
  line: DialogueLine,
): Film {
  const [firstText, secondText] = splitTextInHalf(line.text);
  const middle = line.startSec + (line.endSec - line.startSec) / 2;
  const first: DialogueLine = { ...line, text: firstText, endSec: middle };
  const second: DialogueLine = {
    ...line,
    id: newId(),
    text: secondText,
    startSec: middle,
  };
  return mapScene(film, sceneId, (scene) => ({
    ...scene,
    dialogueLines: scene.dialogueLines.flatMap((candidate) =>
      candidate.id === line.id ? [first, second] : [candidate],
    ),
  }));
}

export function addCharacter(film: Film, character: Character): Film {
  return { ...film, characters: [...film.characters, character] };
}

/** Sets a Scene's description and adds every Character it mentions to the Scene. */
export function setSceneDescription(
  film: Film,
  sceneId: string,
  description: string,
): Film {
  const mentioned = new Set(mentionedNames(description));
  const described = updateScene(film, sceneId, { description });
  return film.characters
    .filter((character) => mentioned.has(character.name))
    .reduce(
      (current, character) =>
        addCharacterToScene(current, sceneId, character.id),
      described,
    );
}

/** Renames a Character and the mentions of it in every Scene description. */
export function renameCharacter(
  film: Film,
  characterId: string,
  name: string,
): Film {
  const oldName = film.characters.find(
    (character) => character.id === characterId,
  )?.name;
  const renamed = updateCharacter(film, characterId, { name });
  if (oldName === undefined || oldName === name) {
    return renamed;
  }
  return {
    ...renamed,
    scenes: renamed.scenes.map((scene) => ({
      ...scene,
      description: renameMentions(scene.description, oldName, name),
    })),
  };
}

export function updateCharacter(
  film: Film,
  characterId: string,
  change: Partial<Character>,
): Film {
  return {
    ...film,
    characters: film.characters.map((character) =>
      character.id === characterId ? { ...character, ...change } : character,
    ),
  };
}

/** Removes a Character from the Film, its Scenes and every Dialogue Line it speaks. */
export function removeCharacter(film: Film, characterId: string): Film {
  return {
    ...film,
    characters: film.characters.filter(
      (character) => character.id !== characterId,
    ),
    scenes: film.scenes.map((scene) => ({
      ...scene,
      characterIds: scene.characterIds.filter((id) => id !== characterId),
      dialogueLines: scene.dialogueLines
        .filter((line) => line.speakerId !== characterId)
        .map((line) =>
          line.addresseeId === characterId
            ? { ...line, addresseeId: undefined }
            : line,
        ),
    })),
  };
}
