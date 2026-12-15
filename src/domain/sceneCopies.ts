import { newId } from "./factories";
import { addScene } from "./filmEdits";
import type { Film, Scene } from "./schema";

export interface PlacedScene {
  film: Film;
  sceneId: string;
}

function withNewId<T extends { id: string }>(item: T): T {
  return { ...item, id: newId() };
}

/** A Scene with new ids for it and its items, so edits to the copy never touch the original. */
export function cloneScene(scene: Scene, title: string): Scene {
  return {
    ...scene,
    id: newId(),
    title,
    dialogueLines: scene.dialogueLines.map(withNewId),
    sounds: scene.sounds.map(withNewId),
    cameraMoves: scene.cameraMoves.map(withNewId),
  };
}

/**
 * Inserts a copy of `scene` right after the Scene `afterSceneId`, or at the end of the Film when
 * none is given. Characters removed from the Film since the copy was made are left out.
 */
export function pasteScene(
  film: Film,
  scene: Scene,
  { title, afterSceneId }: { title: string; afterSceneId?: string },
): PlacedScene {
  const characterIds = new Set(
    film.characters.map((character) => character.id),
  );
  const copy = {
    ...cloneScene(scene, title),
    characterIds: scene.characterIds.filter((id) => characterIds.has(id)),
  };
  const after = film.scenes.findIndex(
    (candidate) => candidate.id === afterSceneId,
  );
  const index = after < 0 ? film.scenes.length : after + 1;
  return { film: addScene(film, copy, index), sceneId: copy.id };
}

/** A copy of the Scene right after it; undefined when the Scene is gone. */
export function duplicateScene(
  film: Film,
  sceneId: string,
  title: (original: Scene) => string,
): PlacedScene | undefined {
  const scene = film.scenes.find((candidate) => candidate.id === sceneId);
  return (
    scene &&
    pasteScene(film, scene, { title: title(scene), afterSceneId: sceneId })
  );
}
