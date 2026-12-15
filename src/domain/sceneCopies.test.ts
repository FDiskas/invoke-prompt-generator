import { describe, expect, test } from "bun:test";
import { createSound } from "./factories";
import { cloneScene, duplicateScene, pasteScene } from "./sceneCopies";
import type { Film, Scene } from "./schema";
import { resolveSegments } from "./segmentPrompts";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";

/** Two Scenes; the first has a Character, a Dialogue Line and a Sound. */
function filmWithRichScene(): Film {
  const base = withCharacter(filmWithScenes([10, 5]), "Rūta");
  const speaker = base.characters[0]?.id ?? "";
  return updateScene(base, 0, {
    description: "Rūta runs out",
    characterIds: [speaker],
    dialogueLines: [dialogueLine(speaker, 1, 3)],
    sounds: [createSound(0)],
  });
}

function firstScene(film: Film): Scene {
  const [scene] = film.scenes;
  if (!scene) {
    throw new Error("The test Film has no Scene");
  }
  return scene;
}

function titleOfCopy(scene: { title: string }): string {
  return `${scene.title} (copy)`;
}

describe("cloneScene", () => {
  test("the copy gets a new Scene id", () => {
    const scene = firstScene(filmWithRichScene());
    expect(cloneScene(scene, "Copy").id).not.toBe(scene.id);
  });

  test("the copy's items get new ids", () => {
    const scene = firstScene(filmWithRichScene());
    const copy = cloneScene(scene, "Copy");
    expect(copy.sounds[0]?.id).not.toBe(scene.sounds[0]?.id);
  });

  test("the copy keeps the description, Characters and timing", () => {
    const scene = firstScene(filmWithRichScene());
    const copy = cloneScene(scene, "Copy");
    expect({
      description: copy.description,
      characterIds: copy.characterIds,
      line: [copy.dialogueLines[0]?.startSec, copy.dialogueLines[0]?.endSec],
    }).toEqual({
      description: scene.description,
      characterIds: scene.characterIds,
      line: [1, 3],
    });
  });
});

describe("pasteScene", () => {
  test("the copy goes right after the given Scene", () => {
    const film = filmWithRichScene();
    const placed = pasteScene(film, firstScene(film), {
      title: "Copy",
      afterSceneId: film.scenes[0]?.id,
    });
    expect(placed.film.scenes.map((scene) => scene.title)).toEqual([
      "Scene 1",
      "Copy",
      "Scene 2",
    ]);
  });

  test("without a Scene the copy goes to the end", () => {
    const film = filmWithRichScene();
    const placed = pasteScene(film, firstScene(film), { title: "Copy" });
    expect(placed.film.scenes.at(-1)?.id).toBe(placed.sceneId);
  });

  test("a Character removed since the copy is left out", () => {
    const film = filmWithRichScene();
    const copied = firstScene(film);
    const withoutCharacters = { ...film, characters: [] };
    const placed = pasteScene(withoutCharacters, copied, { title: "Copy" });
    expect(placed.film.scenes.at(-1)?.characterIds).toEqual([]);
  });
});

describe("duplicateScene", () => {
  test("the duplicate is named by the given title", () => {
    const film = filmWithRichScene();
    const placed = duplicateScene(film, film.scenes[0]?.id ?? "", titleOfCopy);
    expect(placed?.film.scenes[1]?.title).toBe("Scene 1 (copy)");
  });

  test("the duplicate starts with the template prompt", () => {
    const film = filmWithRichScene();
    const placed = duplicateScene(film, film.scenes[0]?.id ?? "", titleOfCopy);
    const statuses = resolveSegments(placed?.film ?? film).map(
      (resolved) => resolved.status,
    );
    expect(statuses[1]).toBe("template");
  });

  test("an unknown Scene gives nothing", () => {
    expect(
      duplicateScene(filmWithRichScene(), "missing", titleOfCopy),
    ).toBeUndefined();
  });
});
