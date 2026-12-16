import { describe, expect, test } from "bun:test";
import { type Film, filmSchema } from "../schema";
import { validateFilm } from "../validation";
import {
  createExample,
  DEFAULT_EXAMPLE_ID,
  EXAMPLE_IDS,
  isExampleId,
} from "./examples";

const allLines = (film: Film) =>
  film.scenes.flatMap((scene) => scene.dialogueLines);

describe.each(EXAMPLE_IDS)("example %s", (id) => {
  test("is a valid film that passes validation", () => {
    const film = createExample(id);
    expect(filmSchema.parse(film)).toBeDefined();
    expect(validateFilm(film)).toEqual([]);
  });

  test("has dialogue", () => {
    expect(allLines(createExample(id)).length).toBeGreaterThan(0);
  });

  test("has film music", () => {
    expect(createExample(id).music?.length).toBeGreaterThan(0);
  });

  test("gives every copy its own ids", () => {
    expect(createExample(id).id).not.toBe(createExample(id).id);
  });
});

describe("the examples together", () => {
  test("include a vertical film for Shorts", () => {
    const ratios = EXAMPLE_IDS.map((id) => createExample(id).aspectRatio);
    expect(ratios).toContain("9:16");
  });
});

describe("midnight ramen example", () => {
  const film = createExample("midnight-ramen");

  test("has two on-screen characters who speak", () => {
    const speakers = new Set(allLines(film).map((line) => line.speakerId));
    const onScreenSpeakers = film.characters.filter(
      (character) => !character.offScreen && speakers.has(character.id),
    );
    expect(onScreenSpeakers.length).toBe(2);
  });

  test("has a voice-only narrator", () => {
    expect(film.characters.some((character) => character.offScreen)).toBe(
      true,
    );
  });
});

describe("isExampleId", () => {
  test("accepts a known id", () => {
    expect(isExampleId(DEFAULT_EXAMPLE_ID)).toBe(true);
  });

  test("rejects an unknown id", () => {
    expect(isExampleId("lighthouse")).toBe(false);
  });

  test("rejects an inherited object key", () => {
    expect(isExampleId("toString")).toBe(false);
  });
});
