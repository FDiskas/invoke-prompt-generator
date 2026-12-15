import { describe, expect, test } from "bun:test";
import { createSound } from "./factories";
import {
  fitFilmToScenes,
  moveScene,
  moveSceneTo,
  renameCharacter,
  setSceneDescription,
  removeCharacter,
  resizeTrackItem,
  setDialogueSpeaker,
  setDialogueText,
  splitDialogueLine,
} from "./filmEdits";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";

function filmWithLine() {
  const base = withCharacter(filmWithScenes([10]), "Jonas");
  const speaker = base.characters[0]?.id ?? "";
  const line = { ...dialogueLine(speaker, 2, 6), text: "one two three four" };
  const film = updateScene(base, 0, {
    characterIds: [speaker],
    dialogueLines: [line],
  });
  return { film, line, sceneId: film.scenes[0]?.id ?? "", speaker };
}

describe("film edits", () => {
  test("moving a Scene right swaps it with the next one", () => {
    const film = filmWithScenes([1, 2]);
    expect(
      moveScene(film, film.scenes[0]?.id ?? "", 1).scenes.map(
        (scene) => scene.durationSec,
      ),
    ).toEqual([2, 1]);
  });

  test("moving the last Scene right changes nothing", () => {
    const film = filmWithScenes([1, 2]);
    expect(moveScene(film, film.scenes[1]?.id ?? "", 1)).toBe(film);
  });

  test("splitting a Dialogue Line keeps all its words", () => {
    const { film, line, sceneId } = filmWithLine();
    const lines =
      splitDialogueLine(film, sceneId, line).scenes[0]?.dialogueLines ?? [];
    expect(lines.map((item) => item.text).join(" ")).toBe("one two three four");
  });

  test("the two halves of a split line touch without overlap", () => {
    const { film, line, sceneId } = filmWithLine();
    const [first, second] =
      splitDialogueLine(film, sceneId, line).scenes[0]?.dialogueLines ?? [];
    expect(first?.endSec).toBe(second?.startSec);
  });

  test("new dialogue text sets the line length from the word count", () => {
    const { film, line, sceneId } = filmWithLine();
    const updated = setDialogueText(film, sceneId, line, "a b c d e");
    expect(updated.scenes[0]?.dialogueLines[0]?.endSec).toBe(line.startSec + 2);
  });

  test("an item cannot grow past its Scene", () => {
    const { film, line, sceneId } = filmWithLine();
    const updated = resizeTrackItem(
      film,
      { sceneId, track: "dialogueLines", itemId: line.id },
      50,
    );
    expect(updated.scenes[0]?.dialogueLines[0]?.endSec).toBe(10);
  });

  test("removing a Character removes the lines it speaks", () => {
    const { film, speaker } = filmWithLine();
    expect(
      removeCharacter(film, speaker).scenes[0]?.dialogueLines,
    ).toHaveLength(0);
  });

  test("removing a Character removes it from Scenes", () => {
    const { film, speaker } = filmWithLine();
    expect(removeCharacter(film, speaker).scenes[0]?.characterIds).toEqual([]);
  });

  test("a line given to another speaker gets that speaker", () => {
    const { film, line, sceneId } = withSecondCharacter();
    const marija = film.characters[1]?.id ?? "";
    const changed = setDialogueSpeaker(
      film,
      { sceneId, itemId: line.id },
      marija,
    );
    expect(changed.scenes[0]?.dialogueLines[0]?.speakerId).toBe(marija);
  });

  test("the new speaker joins the Scene", () => {
    const { film, line, sceneId } = withSecondCharacter();
    const marija = film.characters[1]?.id ?? "";
    const changed = setDialogueSpeaker(
      film,
      { sceneId, itemId: line.id },
      marija,
    );
    expect(changed.scenes[0]?.characterIds).toContain(marija);
  });

  test("a speaker no longer speaks to itself", () => {
    const { film, line, sceneId } = withSecondCharacter();
    const marija = film.characters[1]?.id ?? "";
    const addressed = setDialogueSpeaker(
      updateScene(film, 0, {
        dialogueLines: [{ ...line, addresseeId: marija }],
      }),
      { sceneId, itemId: line.id },
      marija,
    );
    expect(addressed.scenes[0]?.dialogueLines[0]).toMatchObject({
      speakerId: marija,
      addresseeId: undefined,
    });
  });

  test("giving a line to its own speaker changes nothing", () => {
    const { film, line, sceneId, speaker } = filmWithLine();
    expect(
      setDialogueSpeaker(film, { sceneId, itemId: line.id }, speaker),
    ).toBe(film);
  });
});

function withSecondCharacter() {
  const setup = filmWithLine();
  return { ...setup, film: withCharacter(setup.film, "Marija") };
}

describe("fitFilmToScenes", () => {
  /** One 10 s Scene with a Sound from 2 s to 8 s. */
  function filmWithSound() {
    const sound = { ...createSound(2), endSec: 8 };
    return updateScene(filmWithScenes([10]), 0, { sounds: [sound] });
  }

  function shortenedTo(seconds: number) {
    return fitFilmToScenes(
      updateScene(filmWithSound(), 0, { durationSec: seconds }),
    );
  }

  test("the Film lasts as long as its Scenes", () => {
    const film = { ...filmWithScenes([10, 12]), durationSec: 30 };
    expect(fitFilmToScenes(film).durationSec).toBe(22);
  });

  test("a Film without Scenes keeps its length", () => {
    const film = { ...filmWithScenes([]), durationSec: 30 };
    expect(fitFilmToScenes(film).durationSec).toBe(30);
  });

  test("an item past the new Scene end is shortened to it", () => {
    expect(shortenedTo(5).scenes[0]?.sounds[0]?.endSec).toBe(5);
  });

  test("an item that would be shorter than the minimum is dropped", () => {
    expect(shortenedTo(2.2).scenes[0]?.sounds).toEqual([]);
  });

  test("an item inside its Scene stays the same", () => {
    const film = filmWithSound();
    expect(fitFilmToScenes(film).scenes[0]).toBe(film.scenes[0]);
  });

  test("Film music is shortened to the Film end", () => {
    const film = {
      ...filmWithScenes([10]),
      music: [{ id: "m", startSec: 4, endSec: 20, description: "" }],
    };
    expect(fitFilmToScenes(film).music?.[0]?.endSec).toBe(10);
  });

  test("Film music past the Film end is dropped", () => {
    const film = {
      ...filmWithScenes([10]),
      music: [{ id: "m", startSec: 12, endSec: 20, description: "" }],
    };
    expect(fitFilmToScenes(film).music).toEqual([]);
  });
});

describe("moveSceneTo", () => {
  function orderAfterMove(from: number, toIndex: number): number[] {
    const film = filmWithScenes([1, 2, 3]);
    return moveSceneTo(film, film.scenes[from]?.id ?? "", toIndex).scenes.map(
      (scene) => scene.durationSec,
    );
  }

  test("index 0 puts the Scene first", () => {
    expect(orderAfterMove(2, 0)).toEqual([3, 1, 2]);
  });

  test("the Scene count puts the Scene last", () => {
    expect(orderAfterMove(0, 3)).toEqual([2, 3, 1]);
  });

  test("an index past the end puts the Scene last", () => {
    expect(orderAfterMove(0, 99)).toEqual([2, 3, 1]);
  });

  test("a move into the middle lands before the Scene at that index", () => {
    expect(orderAfterMove(0, 2)).toEqual([2, 1, 3]);
  });

  test("the index right after the Scene changes nothing", () => {
    const film = filmWithScenes([1, 2, 3]);
    expect(moveSceneTo(film, film.scenes[1]?.id ?? "", 2)).toBe(film);
  });

  test("an unknown Scene changes nothing", () => {
    const film = filmWithScenes([1, 2, 3]);
    expect(moveSceneTo(film, "missing", 0)).toBe(film);
  });
});

describe("Character mentions in Scene descriptions", () => {
  function filmWithRuta() {
    return withCharacter(filmWithScenes([10]), "Rūta");
  }

  test("a mentioned Character joins the Scene", () => {
    const film = filmWithRuta();
    const sceneId = film.scenes[0]?.id ?? "";
    const result = setSceneDescription(film, sceneId, "@[Rūta] runs out");
    expect(result.scenes[0]?.characterIds).toEqual([
      film.characters[0]?.id ?? "",
    ]);
  });

  test("a mention of an unknown name adds no Character", () => {
    const film = filmWithRuta();
    const sceneId = film.scenes[0]?.id ?? "";
    const result = setSceneDescription(film, sceneId, "@[Nobody] runs out");
    expect(result.scenes[0]?.characterIds).toEqual([]);
  });

  test("renaming a Character renames its mentions", () => {
    const film = updateScene(filmWithRuta(), 0, {
      description: "@[Rūta] runs out",
    });
    const result = renameCharacter(film, film.characters[0]?.id ?? "", "Eglė");
    expect(result.scenes[0]?.description).toBe("@[Eglė] runs out");
  });
});
