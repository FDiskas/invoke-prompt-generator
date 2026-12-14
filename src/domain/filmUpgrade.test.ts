import { describe, expect, test } from "bun:test";
import { createCameraMove } from "./factories";
import { upgradeFilm } from "./filmUpgrade";
import type { CameraMove } from "./schema";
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
