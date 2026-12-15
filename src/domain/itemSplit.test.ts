import { describe, expect, test } from "bun:test";
import { createSound } from "./factories";
import { addFilmMusic, createFilmMusic, filmMusicOf } from "./filmMusic";
import type { ItemRef } from "./itemCopies";
import { splitItem } from "./itemSplit";
import type { Film } from "./schema";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";

function filmWithSound(startSec: number, endSec: number) {
  const sound = { ...createSound(startSec), endSec, description: "Rain" };
  const film = updateScene(filmWithScenes([10]), 0, { sounds: [sound] });
  const ref: ItemRef = {
    track: "sounds",
    sceneId: film.scenes[0]?.id ?? "",
    itemId: sound.id,
  };
  return { film, ref };
}

function filmWithLine() {
  const base = withCharacter(filmWithScenes([10]), "Mara");
  const line = {
    ...dialogueLine(base.characters[0]?.id ?? "", 2, 6),
    text: "one two three four",
  };
  const film = updateScene(base, 0, { dialogueLines: [line] });
  const ref: ItemRef = {
    track: "dialogueLines",
    sceneId: film.scenes[0]?.id ?? "",
    itemId: line.id,
  };
  return { film, ref };
}

function filmWithMusic() {
  const base = filmWithScenes([10, 10]);
  const music = {
    ...createFilmMusic(base, 0),
    endSec: 12,
    description: "Piano",
  };
  const added = addFilmMusic(base, music);
  if (!added) {
    throw new Error("The test music did not fit");
  }
  return {
    film: added.film,
    ref: { track: "filmMusic", itemId: added.itemId } satisfies ItemRef,
  };
}

function soundSpans(film: Film | undefined): number[][] {
  return (film?.scenes[0]?.sounds ?? []).map((sound) => [
    sound.startSec,
    sound.endSec,
  ]);
}

describe("splitItem", () => {
  test("a sound is cut into two touching halves", () => {
    const { film, ref } = filmWithSound(2, 8);
    expect(soundSpans(splitItem(film, ref)?.film)).toEqual([
      [2, 5],
      [5, 8],
    ]);
  });

  test("both halves keep the description", () => {
    const { film, ref } = filmWithSound(2, 8);
    const sounds = splitItem(film, ref)?.film.scenes[0]?.sounds ?? [];
    expect(sounds.map((sound) => sound.description)).toEqual(["Rain", "Rain"]);
  });

  test("the result points at the second half", () => {
    const { film, ref } = filmWithSound(2, 8);
    const placed = splitItem(film, ref);
    expect(placed?.ref.itemId).toBe(placed?.film.scenes[0]?.sounds[1]?.id);
  });

  test("the second half gets a new id", () => {
    const { film, ref } = filmWithSound(2, 8);
    expect(splitItem(film, ref)?.ref.itemId).not.toBe(ref.itemId);
  });

  test("an item shorter than two minimum lengths is not cut", () => {
    const { film, ref } = filmWithSound(2, 2.9);
    expect(splitItem(film, ref)).toBeUndefined();
  });

  test("an item of exactly two minimum lengths is cut", () => {
    const { film, ref } = filmWithSound(2, 3);
    expect(soundSpans(splitItem(film, ref)?.film)).toEqual([
      [2, 2.5],
      [2.5, 3],
    ]);
  });

  test("a missing item is not cut", () => {
    const { film, ref } = filmWithSound(2, 8);
    expect(splitItem(film, { ...ref, itemId: "missing" })).toBeUndefined();
  });

  test("a Dialogue Line keeps all its words", () => {
    const { film, ref } = filmWithLine();
    const lines = splitItem(film, ref)?.film.scenes[0]?.dialogueLines ?? [];
    expect(lines.map((line) => line.text)).toEqual(["one two", "three four"]);
  });

  test("Film music is cut on the Film's time", () => {
    const { film, ref } = filmWithMusic();
    const music = filmMusicOf(splitItem(film, ref)?.film ?? film);
    expect(
      music.map((item) => [item.startSec, item.endSec, item.description]),
    ).toEqual([
      [0, 6, "Piano"],
      [6, 12, "Piano"],
    ]);
  });
});
