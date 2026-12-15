import { describe, expect, test } from "bun:test";
import { filmMusicOf } from "@/domain/filmMusic";
import { filmWithScenes, withCharacter } from "@/domain/testFilm";
import { applyDrop, type Drop } from "./dropRules";

const PIXELS_PER_SECOND = 16;
const AT_START = {
  atSec: 0,
  pointerSec: 0,
  deltaSec: 0,
  pixelsPerSecond: PIXELS_PER_SECOND,
};

function sceneFilm() {
  const film = withCharacter(filmWithScenes([10]), "Jonas");
  return {
    film,
    sceneId: film.scenes[0]?.id ?? "",
    characterId: film.characters[0]?.id ?? "",
  };
}

function drop(film: ReturnType<typeof sceneFilm>["film"], value: Drop) {
  return applyDrop(film, value, "New scene").film;
}

describe("applyDrop", () => {
  test("a new Scene dropped at the end is appended", () => {
    const { film } = sceneFilm();
    const result = drop(film, {
      payload: { kind: "newScene" },
      target: { kind: "timelineEnd" },
      position: AT_START,
    });
    expect(result.scenes.at(-1)?.title).toBe("New scene");
  });

  test("a new Scene extends the Film duration", () => {
    const { film } = sceneFilm();
    const result = drop(film, {
      payload: { kind: "newScene" },
      target: { kind: "timelineEnd" },
      position: AT_START,
    });
    expect(result.durationSec).toBe(20);
  });

  test("a Sound lands where it is dropped", () => {
    const { film, sceneId } = sceneFilm();
    const result = drop(film, {
      payload: { kind: "newItem", track: "sounds" },
      target: { kind: "sceneTrack", sceneId, track: "sounds" },
      position: { ...AT_START, atSec: 3 },
    });
    expect(result.scenes[0]?.sounds[0]?.startSec).toBe(3);
  });

  test("a Character dropped on the dialogue track speaks a new line", () => {
    const { film, sceneId, characterId } = sceneFilm();
    const result = drop(film, {
      payload: { kind: "character", characterId },
      target: { kind: "sceneTrack", sceneId, track: "dialogueLines" },
      position: AT_START,
    });
    expect(result.scenes[0]?.dialogueLines[0]?.speakerId).toBe(characterId);
  });

  test("a Character dropped on the Scene joins it", () => {
    const { film, sceneId, characterId } = sceneFilm();
    const result = drop(film, {
      payload: { kind: "character", characterId },
      target: { kind: "sceneCharacters", sceneId },
      position: AT_START,
    });
    expect(result.scenes[0]?.characterIds).toEqual([characterId]);
  });

  test("a dialogue line without any Character is not created", () => {
    const film = filmWithScenes([10]);
    const sceneId = film.scenes[0]?.id ?? "";
    const result = drop(film, {
      payload: { kind: "newItem", track: "dialogueLines" },
      target: { kind: "sceneTrack", sceneId, track: "dialogueLines" },
      position: AT_START,
    });
    expect(result.scenes[0]?.dialogueLines).toHaveLength(0);
  });

  test("a moved item stays inside its Scene", () => {
    const { film, sceneId } = sceneFilm();
    const withSound = drop(film, {
      payload: { kind: "newItem", track: "sounds" },
      target: { kind: "sceneTrack", sceneId, track: "sounds" },
      position: AT_START,
    });
    const itemId = withSound.scenes[0]?.sounds[0]?.id ?? "";
    const moved = drop(withSound, {
      payload: { kind: "existingItem", sceneId, track: "sounds", itemId },
      target: { kind: "sceneTrack", sceneId, track: "sounds" },
      position: { ...AT_START, deltaSec: 100 },
    });
    expect(moved.scenes[0]?.sounds[0]?.endSec).toBe(10);
  });

  test("a camera move dropped on another one goes into the free gap", () => {
    const { film, sceneId } = sceneFilm();
    const dropCamera = (current: typeof film, atSec: number) =>
      drop(current, {
        payload: { kind: "newItem", track: "cameraMoves" },
        target: { kind: "sceneTrack", sceneId, track: "cameraMoves" },
        position: { ...AT_START, atSec },
      });
    const moves =
      dropCamera(dropCamera(film, 0), 1).scenes[0]?.cameraMoves ?? [];
    expect(moves[1]?.startSec).toBe(moves[0]?.endSec);
  });

  test("a new item snaps to the edge of a nearby item", () => {
    const { film, sceneId } = sceneFilm();
    const withSound = drop(film, {
      payload: { kind: "newItem", track: "sounds" },
      target: { kind: "sceneTrack", sceneId, track: "sounds" },
      position: AT_START,
    });
    const soundEnd = withSound.scenes[0]?.sounds[0]?.endSec ?? 0;
    const result = drop(withSound, {
      payload: { kind: "newItem", track: "cameraMoves" },
      target: { kind: "sceneTrack", sceneId, track: "cameraMoves" },
      position: { ...AT_START, atSec: soundEnd + 0.3 },
    });
    expect(result.scenes[0]?.cameraMoves[0]?.startSec).toBe(soundEnd);
  });

  test("a new dialogue line dropped on a Character row is spoken by that Character", () => {
    const { film, sceneId } = sceneFilm();
    const withMarija = withCharacter(film, "Marija");
    const marija = withMarija.characters[1]?.id ?? "";
    const result = drop(withMarija, {
      payload: { kind: "newItem", track: "dialogueLines" },
      target: {
        kind: "sceneTrack",
        sceneId,
        track: "dialogueLines",
        speakerId: marija,
      },
      position: AT_START,
    });
    expect(result.scenes[0]?.dialogueLines[0]?.speakerId).toBe(marija);
  });

  test("a dialogue line moved to another Character row changes its speaker", () => {
    const { film, sceneId, characterId } = sceneFilm();
    const withMarija = withCharacter(film, "Marija");
    const marija = withMarija.characters[1]?.id ?? "";
    const spoken = drop(withMarija, {
      payload: { kind: "character", characterId },
      target: { kind: "sceneTrack", sceneId, track: "dialogueLines" },
      position: AT_START,
    });
    const itemId = spoken.scenes[0]?.dialogueLines[0]?.id ?? "";
    const result = drop(spoken, {
      payload: {
        kind: "existingItem",
        sceneId,
        track: "dialogueLines",
        itemId,
      },
      target: {
        kind: "sceneTrack",
        sceneId,
        track: "dialogueLines",
        speakerId: marija,
      },
      position: AT_START,
    });
    expect(result.scenes[0]?.dialogueLines[0]?.speakerId).toBe(marija);
  });

  test("Film music dropped on the Music row plays to the end of the Film", () => {
    const film = filmWithScenes([10, 10]);
    const result = drop(film, {
      payload: { kind: "newFilmMusic" },
      target: { kind: "filmMusic" },
      position: { ...AT_START, atSec: 4 },
    });
    expect(filmMusicOf(result)[0]).toMatchObject({ startSec: 4, endSec: 20 });
  });

  test("Film music dropped on a Scene track is not added", () => {
    const { film, sceneId } = sceneFilm();
    const result = drop(film, {
      payload: { kind: "newFilmMusic" },
      target: { kind: "sceneTrack", sceneId, track: "sounds" },
      position: AT_START,
    });
    expect(filmMusicOf(result)).toEqual([]);
  });

  test("moved Film music snaps to the next Scene start", () => {
    const film = filmWithScenes([10, 10]);
    const added = drop(film, {
      payload: { kind: "newFilmMusic" },
      target: { kind: "filmMusic" },
      position: AT_START,
    });
    const shortened = {
      ...added,
      music: filmMusicOf(added).map((item) => ({ ...item, endSec: 5 })),
    };
    const itemId = filmMusicOf(shortened)[0]?.id ?? "";
    const result = drop(shortened, {
      payload: { kind: "existingFilmMusic", itemId },
      target: { kind: "filmMusic" },
      position: { ...AT_START, deltaSec: 9.8 },
    });
    expect(filmMusicOf(result)[0]?.startSec).toBe(10);
  });
});

describe("dropping Scenes", () => {
  /** Scenes of 10, 20 and 30 s: their lengths show their order. */
  function threeScenes() {
    return filmWithScenes([10, 20, 30]);
  }

  function lengths(film: ReturnType<typeof threeScenes>): number[] {
    return film.scenes.map((scene) => scene.durationSec);
  }

  function dropSceneOn(
    film: ReturnType<typeof threeScenes>,
    {
      moved,
      target,
      pointerSec,
    }: { moved: number; target: number; pointerSec: number },
  ) {
    return drop(film, {
      payload: { kind: "existingScene", sceneId: film.scenes[moved]?.id ?? "" },
      target: {
        kind: "sceneCharacters",
        sceneId: film.scenes[target]?.id ?? "",
      },
      position: { ...AT_START, pointerSec },
    });
  }

  test("a Scene dropped on the first half of the first Scene moves to the start", () => {
    const film = threeScenes();
    expect(
      lengths(dropSceneOn(film, { moved: 2, target: 0, pointerSec: 2 })),
    ).toEqual([30, 10, 20]);
  });

  test("a Scene dropped on the second half of the last Scene moves to the end", () => {
    const film = threeScenes();
    expect(
      lengths(dropSceneOn(film, { moved: 0, target: 2, pointerSec: 20 })),
    ).toEqual([20, 30, 10]);
  });

  test("a Scene dropped on the second half of the Scene before it stays", () => {
    const film = threeScenes();
    expect(
      lengths(dropSceneOn(film, { moved: 1, target: 0, pointerSec: 8 })),
    ).toEqual([10, 20, 30]);
  });

  test("a Scene dropped on the end zone moves to the end", () => {
    const film = threeScenes();
    const result = drop(film, {
      payload: { kind: "existingScene", sceneId: film.scenes[0]?.id ?? "" },
      target: { kind: "timelineEnd" },
      position: AT_START,
    });
    expect(lengths(result)).toEqual([20, 30, 10]);
  });

  test("a moved Scene is selected", () => {
    const film = threeScenes();
    const sceneId = film.scenes[2]?.id ?? "";
    const result = applyDrop(
      film,
      {
        payload: { kind: "existingScene", sceneId },
        target: { kind: "timelineEnd" },
        position: AT_START,
      },
      "New scene",
    );
    expect(result.selection).toEqual({ kind: "scene", sceneId });
  });

  test("a new Scene dropped on the first half of a Scene goes before it", () => {
    const film = threeScenes();
    const result = drop(film, {
      payload: { kind: "newScene" },
      target: { kind: "sceneCharacters", sceneId: film.scenes[0]?.id ?? "" },
      position: { ...AT_START, pointerSec: 1 },
    });
    expect(result.scenes[0]?.title).toBe("New scene");
  });
});
