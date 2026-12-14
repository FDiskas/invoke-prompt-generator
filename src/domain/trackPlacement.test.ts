import { describe, expect, test } from "bun:test";
import { createCameraMove, createScene, createSound } from "./factories";
import type { Scene } from "./schema";
import {
  freeGaps,
  maxEndSec,
  placeMovedSpan,
  placeNewSpan,
} from "./trackPlacement";

function sceneWithCameras(spans: [number, number][]): Scene {
  const cameraMoves = spans.map(([startSec, endSec]) => ({
    ...createCameraMove(startSec),
    endSec,
  }));
  return { ...createScene("S", 10), cameraMoves };
}

describe("track placement", () => {
  test("an empty exclusive track is one free gap", () => {
    expect(freeGaps(sceneWithCameras([]), "cameraMoves")).toEqual([
      { startSec: 0, endSec: 10 },
    ]);
  });

  test("free gaps lie between camera moves", () => {
    expect(freeGaps(sceneWithCameras([[2, 4]]), "cameraMoves")).toEqual([
      { startSec: 0, endSec: 2 },
      { startSec: 4, endSec: 10 },
    ]);
  });

  test("sounds may overlap, so the whole Scene is free", () => {
    const scene = {
      ...createScene("S", 10),
      sounds: [{ ...createSound(0), endSec: 10 }],
    };
    expect(freeGaps(scene, "sounds")).toEqual([{ startSec: 0, endSec: 10 }]);
  });

  test("a new camera move shrinks to fit a small gap", () => {
    const scene = sceneWithCameras([
      [0, 2],
      [3, 10],
    ]);
    expect(
      placeNewSpan(scene, "cameraMoves", { startSec: 2, lengthSec: 4 }),
    ).toEqual({ startSec: 2, endSec: 3 });
  });

  test("a new camera move is refused when the gap is too small", () => {
    const scene = sceneWithCameras([
      [0, 2],
      [2.2, 10],
    ]);
    expect(
      placeNewSpan(scene, "cameraMoves", { startSec: 2, lengthSec: 4 }),
    ).toBeUndefined();
  });

  test("a moved camera move keeps its length and stops at its neighbour", () => {
    const scene = sceneWithCameras([
      [0, 2],
      [6, 8],
    ]);
    const movedId = scene.cameraMoves[1]?.id;
    expect(
      placeMovedSpan(scene, "cameraMoves", {
        startSec: 1.5,
        lengthSec: 2,
        itemId: movedId,
      }),
    ).toEqual({
      startSec: 2,
      endSec: 4,
    });
  });

  test("a moved camera move goes to the nearest gap where it fits", () => {
    const scene = sceneWithCameras([
      [0, 4],
      [4, 6],
      [6.5, 10],
    ]);
    const movedId = scene.cameraMoves[0]?.id;
    expect(
      placeMovedSpan(scene, "cameraMoves", {
        startSec: 5.5,
        lengthSec: 4,
        itemId: movedId,
      }),
    ).toEqual({
      startSec: 0,
      endSec: 4,
    });
  });

  test("a new camera move dropped on another one goes into the nearest free gap", () => {
    const scene = sceneWithCameras([[0, 4]]);
    expect(
      placeNewSpan(scene, "cameraMoves", { startSec: 1, lengthSec: 4 }),
    ).toEqual({ startSec: 4, endSec: 8 });
  });

  test("resizing stops at the next camera move", () => {
    const scene = sceneWithCameras([
      [0, 2],
      [5, 8],
    ]);
    const first = scene.cameraMoves[0];
    expect(first && maxEndSec(scene, "cameraMoves", first)).toBe(5);
  });
});
