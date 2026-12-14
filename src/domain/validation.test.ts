import { describe, expect, test } from "bun:test";
import { createFilm } from "./factories";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";
import { validateFilm } from "./validation";

function codes(film: ReturnType<typeof createFilm>): string[] {
  return validateFilm(film).map((issue) => issue.code);
}

function filmWithSpeaker() {
  const film = withCharacter(filmWithScenes([20]), "Marija");
  return { film, speaker: film.characters[0]?.id ?? "" };
}

describe("validateFilm", () => {
  test("a Film without Scenes cannot export", () => {
    expect(codes(createFilm("Empty"))).toEqual(["noScenes"]);
  });

  test("a Film whose Scenes fill its duration is valid", () => {
    expect(codes(filmWithScenes([10, 20]))).toEqual([]);
  });

  test("Scenes shorter than the Film are reported", () => {
    const film = { ...filmWithScenes([10]), durationSec: 12 };
    expect(codes(film)).toEqual(["durationMismatch"]);
  });

  test("overlapping Dialogue Lines are reported", () => {
    const { film, speaker } = filmWithSpeaker();
    const lines = [dialogueLine(speaker, 1, 4), dialogueLine(speaker, 3, 5)];
    expect(codes(updateScene(film, 0, { dialogueLines: lines }))).toEqual([
      "dialogueOverlap",
    ]);
  });

  test("touching Dialogue Lines do not overlap", () => {
    const { film, speaker } = filmWithSpeaker();
    const lines = [dialogueLine(speaker, 1, 4), dialogueLine(speaker, 4, 5)];
    expect(codes(updateScene(film, 0, { dialogueLines: lines }))).toEqual([]);
  });

  test("a Dialogue Line longer than 14 seconds is reported", () => {
    const { film, speaker } = filmWithSpeaker();
    expect(
      codes(
        updateScene(film, 0, {
          dialogueLines: [dialogueLine(speaker, 0, 14.5)],
        }),
      ),
    ).toEqual(["dialogueTooLong"]);
  });

  test("a Dialogue Line of exactly 14 seconds is valid", () => {
    const { film, speaker } = filmWithSpeaker();
    expect(
      codes(
        updateScene(film, 0, { dialogueLines: [dialogueLine(speaker, 0, 14)] }),
      ),
    ).toEqual([]);
  });

  test("an item past the Scene end is reported", () => {
    const { film, speaker } = filmWithSpeaker();
    expect(
      codes(
        updateScene(film, 0, {
          dialogueLines: [dialogueLine(speaker, 19, 21)],
        }),
      ),
    ).toEqual(["itemOutsideScene"]);
  });

  test("reference mode needs an image in the first Scene", () => {
    const film = {
      ...filmWithScenes([10]),
      continuityMode: "reference" as const,
    };
    expect(codes(film)).toEqual(["referenceModeNeedsReference"]);
  });
});
