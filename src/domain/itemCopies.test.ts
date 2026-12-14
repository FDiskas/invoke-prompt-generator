import { describe, expect, test } from "bun:test";
import { createCameraMove, createSound } from "./factories";
import { addTrackItem } from "./filmEdits";
import { addFilmMusic, createFilmMusic, filmMusicOf } from "./filmMusic";
import { copyItem, duplicateItem, pasteItem } from "./itemCopies";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";

function filmWithCamera() {
  const base = filmWithScenes([10, 10]);
  const move = { ...createCameraMove(0), endSec: 3 };
  const film = addTrackItem(
    base,
    base.scenes[0]?.id ?? "",
    "cameraMoves",
    move,
  );
  return {
    film,
    sceneId: base.scenes[0]?.id ?? "",
    otherSceneId: base.scenes[1]?.id ?? "",
    itemId: move.id,
  };
}

describe("duplicateItem", () => {
  test("the copy starts where the original ends", () => {
    const { film, sceneId, itemId } = filmWithCamera();
    const copy = duplicateItem(film, { track: "cameraMoves", sceneId, itemId });
    expect(
      copy?.film.scenes[0]?.cameraMoves.map((move) => move.startSec),
    ).toEqual([0, 3]);
  });

  test("the copy gets a new id", () => {
    const { film, sceneId, itemId } = filmWithCamera();
    const copy = duplicateItem(film, { track: "cameraMoves", sceneId, itemId });
    expect(copy?.ref.itemId).not.toBe(itemId);
  });

  test("a camera move without room is not duplicated", () => {
    const base = filmWithScenes([4]);
    const sceneId = base.scenes[0]?.id ?? "";
    const move = { ...createCameraMove(0), endSec: 4 };
    const film = addTrackItem(base, sceneId, "cameraMoves", move);
    expect(
      duplicateItem(film, { track: "cameraMoves", sceneId, itemId: move.id }),
    ).toBeUndefined();
  });

  test("Film music is duplicated on top when the Film ends right after it", () => {
    const base = filmWithScenes([10]);
    const added = addFilmMusic(base, createFilmMusic(base, 0));
    const copy =
      added &&
      duplicateItem(added.film, { track: "filmMusic", itemId: added.itemId });
    expect(
      copy && filmMusicOf(copy.film).map((music) => music.startSec),
    ).toEqual([0, 0]);
  });
});

describe("pasteItem", () => {
  test("a pasted item keeps its time from the Scene start", () => {
    const base = filmWithScenes([10, 10]);
    const sound = { ...createSound(2), endSec: 5 };
    const film = addTrackItem(base, base.scenes[0]?.id ?? "", "sounds", sound);
    const copied = copyItem(film, {
      track: "sounds",
      sceneId: base.scenes[0]?.id ?? "",
      itemId: sound.id,
    });
    const pasted = copied && pasteItem(film, copied, base.scenes[1]?.id);
    expect(pasted?.film.scenes[1]?.sounds[0]).toMatchObject({
      startSec: 2,
      endSec: 5,
    });
  });

  test("a pasted dialogue line brings its speaker into the Scene", () => {
    const base = withCharacter(filmWithScenes([10, 10]), "Jonas");
    const speaker = base.characters[0]?.id ?? "";
    const film = updateScene(base, 0, {
      dialogueLines: [dialogueLine(speaker, 0, 2)],
    });
    const copied = copyItem(film, {
      track: "dialogueLines",
      sceneId: film.scenes[0]?.id ?? "",
      itemId: film.scenes[0]?.dialogueLines[0]?.id ?? "",
    });
    const pasted = copied && pasteItem(film, copied, film.scenes[1]?.id);
    expect(pasted?.film.scenes[1]?.characterIds).toEqual([speaker]);
  });

  test("a Scene item needs a target Scene", () => {
    const { film, sceneId, itemId } = filmWithCamera();
    const copied = copyItem(film, { track: "cameraMoves", sceneId, itemId });
    expect(copied && pasteItem(film, copied, undefined)).toBeUndefined();
  });
});
