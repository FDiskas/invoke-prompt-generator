import { describe, expect, test } from "bun:test";
import { createCameraMove, createSound } from "./factories";
import { upgradeFilm } from "./filmUpgrade";
import type { CameraMove, Film } from "./schema";
import { filmWithScenes, updateScene } from "./testFilm";

function filmWithMovement(movement: string) {
  const move = { ...createCameraMove(0), movement } as unknown as CameraMove;
  return updateScene(filmWithScenes([5]), 0, { cameraMoves: [move] });
}

describe("upgradeFilm", () => {
  test("an old dolly in becomes push in", () => {
    const film = upgradeFilm(filmWithMovement("dolly in"));
    expect(film.scenes[0]?.cameraMoves[0]?.movement).toBe("push in");
  });

  test("an old dolly out becomes pull out", () => {
    const film = upgradeFilm(filmWithMovement("dolly out"));
    expect(film.scenes[0]?.cameraMoves[0]?.movement).toBe("pull out");
  });

  test("a current movement stays the same", () => {
    const film = upgradeFilm(filmWithMovement("arc"));
    expect(film.scenes[0]?.cameraMoves[0]?.movement).toBe("arc");
  });
});

/** A Film saved before prompts were tied to Scenes: one prompt under a Film-wide Segment number. */
function filmWithLegacyPrompt(segmentIndex: number): Film {
  const film = filmWithScenes([5, 5]);
  return {
    ...film,
    segmentPrompts: [
      { segmentIndex, fingerprint: "", text: "Old prompt", editedByUser: true },
    ],
  };
}

describe("upgradeFilm ties old prompts to Scenes", () => {
  test("an old prompt belongs to the Scene its Segment number points to", () => {
    const film = filmWithLegacyPrompt(1);
    const [prompt] = upgradeFilm(film).segmentPrompts;
    expect(prompt).toEqual({
      sceneId: film.scenes[1]?.id,
      scenePart: 0,
      fingerprint: "",
      text: "Old prompt",
      editedByUser: true,
    });
  });

  test("an old prompt past the last Segment is dropped", () => {
    expect(upgradeFilm(filmWithLegacyPrompt(2)).segmentPrompts).toEqual([]);
  });

  test("a prompt already tied to a Scene stays the same", () => {
    const upgraded = upgradeFilm(filmWithLegacyPrompt(0));
    expect(upgradeFilm(upgraded).segmentPrompts).toEqual(
      upgraded.segmentPrompts,
    );
  });
});

describe("upgradeFilm fits the Film to its Scenes", () => {
  test("a saved Film length that differs from its Scenes is corrected", () => {
    const film = { ...filmWithScenes([10, 12]), durationSec: 26 };
    expect(upgradeFilm(film).durationSec).toBe(22);
  });

  test("a saved item that sticks out of its Scene is shortened", () => {
    const sound = { ...createSound(4), endSec: 15 };
    const film = updateScene(filmWithScenes([10]), 0, { sounds: [sound] });
    expect(upgradeFilm(film).scenes[0]?.sounds[0]?.endSec).toBe(10);
  });
});
