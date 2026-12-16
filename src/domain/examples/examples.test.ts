import { describe, expect, test } from "bun:test";
import { createExampleFilm } from "./exampleFilm";
import { filmSchema } from "./schema";
import { validateFilm } from "./validation";

describe("createExampleFilm", () => {
  test("is a valid film that passes validation", () => {
    const film = createExampleFilm();
    expect(filmSchema.parse(film)).toBeDefined();
    expect(validateFilm(film)).toEqual([]);
  });

  test("has scenes, a character and dialogue to explore", () => {
    const film = createExampleFilm();
    expect(film.scenes.length).toBeGreaterThan(1);
    expect(film.characters.length).toBe(1);
    expect(
      film.scenes.flatMap((scene) => scene.dialogueLines).length,
    ).toBeGreaterThan(0);
  });

  test("gives every copy its own ids", () => {
    expect(createExampleFilm().id).not.toBe(createExampleFilm().id);
  });
});
