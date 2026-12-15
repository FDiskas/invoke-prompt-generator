import { describe, expect, test } from "bun:test";
import { createCameraMove, createSound } from "./factories";
import type { Film, Scene } from "./schema";
import { sceneSplitPoint, splitScene } from "./sceneSplit";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";

const SPLIT = { secondTitle: "Second half" };

function sceneAt(film: Film, index: number): Scene {
  const scene = film.scenes[index];
  if (!scene) {
    throw new Error(`The test Film has no Scene ${index}`);
  }
  return scene;
}

/** One 10 s Scene with a Dialogue Line at 4–6 s. */
function filmWithLine(): Film {
  const base = withCharacter(filmWithScenes([10]), "Mara");
  const speaker = base.characters[0]?.id ?? "";
  return updateScene(base, 0, {
    characterIds: [speaker],
    dialogueLines: [dialogueLine(speaker, 4, 6)],
  });
}

function split(film: Film, atSec: number): Film {
  const placed = splitScene(film, sceneAt(film, 0).id, { ...SPLIT, atSec });
  if (!placed) {
    throw new Error("The Scene was not split");
  }
  return placed.film;
}

describe("sceneSplitPoint", () => {
  test("keeps a point outside every Dialogue Line", () => {
    expect(sceneSplitPoint(sceneAt(filmWithLine(), 0), 2.5)).toBe(2.5);
  });

  test("moves a point inside a Dialogue Line to its nearer edge", () => {
    expect(sceneSplitPoint(sceneAt(filmWithLine(), 0), 5.4)).toBe(6);
  });

  test("keeps the minimum Scene length at the start", () => {
    expect(sceneSplitPoint(sceneAt(filmWithScenes([10]), 0), 0.2)).toBe(
      undefined,
    );
  });

  test("keeps the minimum Scene length at the end", () => {
    expect(sceneSplitPoint(sceneAt(filmWithScenes([10]), 0), 9.5)).toBe(
      undefined,
    );
  });

  test("a Scene of under two minimum lengths cannot be split", () => {
    expect(sceneSplitPoint(sceneAt(filmWithScenes([1.5]), 0), 0.75)).toBe(
      undefined,
    );
  });
});

describe("splitScene", () => {
  test("two Scenes share the old length", () => {
    const film = split(filmWithScenes([10, 5]), 4);
    expect(film.scenes.map((scene) => scene.durationSec)).toEqual([4, 6, 5]);
  });

  test("the first part keeps the Scene id", () => {
    const film = filmWithScenes([10]);
    expect(sceneAt(split(film, 4), 0).id).toBe(sceneAt(film, 0).id);
  });

  test("the second part gets the given title and joins seamlessly", () => {
    const base = updateScene(filmWithScenes([10]), 0, {
      transition: { kind: "cut" },
      startImageId: "image-1",
    });
    const second = sceneAt(split(base, 4), 1);
    expect([second.title, second.transition, second.startImageId]).toEqual([
      "Second half",
      undefined,
      undefined,
    ]);
  });

  test("the second part keeps the description and Characters", () => {
    const base = filmWithLine();
    const second = sceneAt(
      split(updateScene(base, 0, { description: "Fog" }), 2),
      1,
    );
    expect([second.description, second.characterIds]).toEqual([
      "Fog",
      sceneAt(base, 0).characterIds,
    ]);
  });

  test("a Dialogue Line after the cut moves to the second Scene's time", () => {
    const second = sceneAt(split(filmWithLine(), 3), 1);
    expect(
      second.dialogueLines.map((line) => [line.startSec, line.endSec]),
    ).toEqual([[1, 3]]);
  });

  test("an item across the cut is split into two parts", () => {
    const base = updateScene(filmWithScenes([10]), 0, {
      sounds: [{ ...createSound(2), endSec: 8 }],
    });
    const film = split(base, 5);
    expect(
      film.scenes.map((scene) =>
        scene.sounds.map((sound) => [sound.startSec, sound.endSec]),
      ),
    ).toEqual([[[2, 5]], [[0, 3]]]);
  });

  test("a part shorter than the minimum item length is dropped", () => {
    const base = updateScene(filmWithScenes([10]), 0, {
      cameraMoves: [{ ...createCameraMove(0), endSec: 5.2 }],
    });
    expect(sceneAt(split(base, 5), 1).cameraMoves).toEqual([]);
  });

  test("the items of the second part get new ids", () => {
    const base = updateScene(filmWithScenes([10]), 0, {
      sounds: [{ ...createSound(2), endSec: 8 }],
    });
    const film = split(base, 5);
    expect(sceneAt(film, 1).sounds[0]?.id).not.toBe(
      sceneAt(film, 0).sounds[0]?.id,
    );
  });

  test("an unknown Scene is not split", () => {
    expect(
      splitScene(filmWithScenes([10]), "missing", { ...SPLIT, atSec: 5 }),
    ).toBeUndefined();
  });
});
