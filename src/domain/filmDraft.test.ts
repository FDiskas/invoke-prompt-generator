import { describe, expect, test } from "bun:test";
import { createCharacter } from "./factories";
import {
  applyFilmDraft,
  filmDraftSchema,
  hasTimelineContent,
} from "./filmDraft";
import type { Film } from "./schema";
import { filmWithScenes } from "./testFilm";

const LINA = "Lina";

function draftOf(answer: Record<string, unknown>) {
  return filmDraftSchema.parse(answer);
}

function sceneAnswer(extra: Record<string, unknown> = {}) {
  return { title: "Street", description: "", durationSec: 10, ...extra };
}

function applied(film: Film, answer: Record<string, unknown>): Film {
  return applyFilmDraft(film, draftOf(answer));
}

function firstScene(film: Film) {
  const [scene] = film.scenes;
  if (!scene) throw new Error("no scene");
  return scene;
}

const linaAnswer = {
  name: LINA,
  appearance: "A woman of 25 with long black hair in a red coat",
  voice: "A calm, low female voice",
  language: "lt",
};

describe("filmDraftSchema", () => {
  test("refuses an answer without Scenes", () => {
    expect(() => draftOf({ scenes: [] })).toThrow();
  });

  test("drops a broken Scene and keeps the others", () => {
    const draft = draftOf({ scenes: [{ title: "no length" }, sceneAnswer()] });
    expect(draft.scenes).toHaveLength(1);
  });

  test("turns an unknown camera movement into static", () => {
    const draft = draftOf({
      scenes: [
        sceneAnswer({
          cameraMoves: [
            { startSec: 0, endSec: 4, shotType: "wide", movement: "fly" },
          ],
        }),
      ],
    });
    expect(draft.scenes[0]?.cameraMoves[0]?.movement).toBe("static");
  });

  test("reads null as a missing value", () => {
    const draft = draftOf({
      style: null,
      scenes: [sceneAnswer({ transition: null })],
    });
    expect(draft.scenes[0]?.transition).toBeUndefined();
  });
});

describe("applyFilmDraft", () => {
  const empty = filmWithScenes([]);

  test("replaces the old Scenes", () => {
    const film = applied(filmWithScenes([5, 5]), { scenes: [sceneAnswer()] });
    expect(film.scenes.map((scene) => scene.title)).toEqual(["Street"]);
  });

  test("drops the saved Segment Prompts", () => {
    const withPrompt: Film = {
      ...filmWithScenes([5]),
      segmentPrompts: [{ fingerprint: "x", text: "old", editedByUser: true }],
    };
    expect(
      applied(withPrompt, { scenes: [sceneAnswer()] }).segmentPrompts,
    ).toEqual([]);
  });

  test("keeps the Film settings", () => {
    const film: Film = { ...empty, aspectRatio: "9:16", quality: "ultra" };
    const drafted = applied(film, { scenes: [sceneAnswer()] });
    expect([drafted.aspectRatio, drafted.quality]).toEqual(["9:16", "ultra"]);
  });

  test("adds a drafted Character", () => {
    const film = applied(empty, {
      characters: [linaAnswer],
      scenes: [sceneAnswer()],
    });
    expect(film.characters.map((character) => character.appearance)).toEqual([
      linaAnswer.appearance,
    ]);
  });

  test("keeps the user's Character with the same name", () => {
    const own = { ...createCharacter(LINA), appearance: "Own look" };
    const film = applied(
      { ...empty, characters: [own] },
      {
        characters: [{ ...linaAnswer, name: "lina" }],
        scenes: [sceneAnswer()],
      },
    );
    expect(film.characters).toEqual([own]);
  });

  test("puts mentioned Characters in the Scene", () => {
    const film = applied(empty, {
      characters: [linaAnswer],
      scenes: [sceneAnswer({ description: "@[Lina] walks down the street." })],
    });
    expect(firstScene(film).characterIds).toEqual(
      film.characters.map((character) => character.id),
    );
  });

  test("writes a mention with the Character's own name", () => {
    const film = applied(empty, {
      characters: [linaAnswer],
      scenes: [sceneAnswer({ description: "@[lina] smiles." })],
    });
    expect(firstScene(film).description).toBe("@[Lina] smiles.");
  });

  test("links a Dialogue Line to its speaker", () => {
    const film = applied(empty, {
      characters: [linaAnswer],
      scenes: [
        sceneAnswer({
          dialogueLines: [
            { startSec: 1, endSec: 3, speaker: LINA, text: "Labas" },
          ],
        }),
      ],
    });
    expect(firstScene(film).dialogueLines[0]?.speakerId).toBe(
      film.characters[0]?.id,
    );
  });

  test("gives a Dialogue Line its speaker's language when it has none", () => {
    const film = applied(empty, {
      characters: [linaAnswer],
      scenes: [
        sceneAnswer({
          dialogueLines: [
            { startSec: 1, endSec: 3, speaker: LINA, text: "Labas" },
          ],
        }),
      ],
    });
    expect(firstScene(film).dialogueLines[0]?.language).toBe("lt");
  });

  test("drops a Dialogue Line of an unknown speaker", () => {
    const film = applied(empty, {
      scenes: [
        sceneAnswer({
          dialogueLines: [
            { startSec: 1, endSec: 3, speaker: "Nobody", text: "Hi" },
          ],
        }),
      ],
    });
    expect(firstScene(film).dialogueLines).toEqual([]);
  });

  test("times a Dialogue Line without an end by its words", () => {
    const film = applied(empty, {
      characters: [linaAnswer],
      scenes: [
        sceneAnswer({
          dialogueLines: [
            { startSec: 2, speaker: LINA, text: "one two three four five" },
          ],
        }),
      ],
    });
    expect(firstScene(film).dialogueLines[0]?.endSec).toBe(4);
  });

  test("starts an overlapping camera move when the one before ends", () => {
    const film = applied(empty, {
      scenes: [
        sceneAnswer({
          cameraMoves: [
            { startSec: 0, endSec: 6, shotType: "wide", movement: "static" },
            {
              startSec: 4,
              endSec: 10,
              shotType: "close-up",
              movement: "push in",
            },
          ],
        }),
      ],
    });
    expect(firstScene(film).cameraMoves.map((move) => move.startSec)).toEqual([
      0, 6,
    ]);
  });

  test("drops a camera move that lies inside the one before", () => {
    const film = applied(empty, {
      scenes: [
        sceneAnswer({
          cameraMoves: [
            { startSec: 0, endSec: 10, shotType: "wide", movement: "static" },
            {
              startSec: 3,
              endSec: 5,
              shotType: "close-up",
              movement: "static",
            },
          ],
        }),
      ],
    });
    expect(firstScene(film).cameraMoves).toHaveLength(1);
  });

  test("shortens a sound to the Scene end", () => {
    const film = applied(empty, {
      scenes: [
        sceneAnswer({
          sounds: [{ startSec: 8, endSec: 14, description: "Traffic" }],
        }),
      ],
    });
    expect(firstScene(film).sounds[0]?.endSec).toBe(10);
  });

  test("drops a sound that starts after the Scene ends", () => {
    const film = applied(empty, {
      scenes: [
        sceneAnswer({
          sounds: [{ startSec: 12, endSec: 14, description: "Traffic" }],
        }),
      ],
    });
    expect(firstScene(film).sounds).toEqual([]);
  });

  test("shortens Film music to the Film end", () => {
    const film = applied(empty, {
      scenes: [sceneAnswer(), sceneAnswer()],
      music: [{ startSec: 0, endSec: 30, description: "Slow piano" }],
    });
    expect(film.music?.[0]?.endSec).toBe(20);
  });

  test("gives the first Scene no transition", () => {
    const film = applied(empty, {
      scenes: [sceneAnswer({ transition: "cut" })],
    });
    expect(firstScene(film).transition).toBeUndefined();
  });

  test("gives a later Scene its transition", () => {
    const film = applied(empty, {
      scenes: [sceneAnswer(), sceneAnswer({ transition: "cut" })],
    });
    expect(film.scenes[1]?.transition).toEqual({ kind: "cut" });
  });

  test("uses the drafted Style when the Film has none", () => {
    const film = applied(empty, {
      style: "Live-action",
      scenes: [sceneAnswer()],
    });
    expect(film.style).toBe("Live-action");
  });

  test("keeps the Film Style the user wrote", () => {
    const film = applied(
      { ...empty, style: "Anime" },
      { style: "Live-action", scenes: [sceneAnswer()] },
    );
    expect(film.style).toBe("Anime");
  });
});

describe("hasTimelineContent", () => {
  test("is false for a Film without Scenes or music", () => {
    expect(hasTimelineContent(filmWithScenes([]))).toBe(false);
  });

  test("is true for a Film with a Scene", () => {
    expect(hasTimelineContent(filmWithScenes([5]))).toBe(true);
  });
});
