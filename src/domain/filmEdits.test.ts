import { describe, expect, test } from "bun:test";
import {
  moveScene,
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
