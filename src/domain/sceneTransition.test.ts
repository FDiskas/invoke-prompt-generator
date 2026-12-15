import { describe, expect, test } from "bun:test";
import { createScene } from "./factories";
import type { SceneTransition } from "./schema";
import {
  joinOverlapFrames,
  MAX_TRANSITION_FRAMES,
  MIN_TRANSITION_FRAMES,
  SEAMLESS_JOIN,
  sceneJoin,
  transitionFrames,
} from "./sceneTransition";
import { FPS } from "./timing";

function sceneWith(transition: SceneTransition | undefined) {
  return { ...createScene("Street"), transition };
}

describe("sceneJoin", () => {
  test("a Scene without a transition joins seamlessly", () => {
    expect(sceneJoin(sceneWith(undefined))).toEqual(SEAMLESS_JOIN);
  });

  test("a cut joins without blending", () => {
    expect(sceneJoin(sceneWith({ kind: "cut" }))).toEqual({
      transition: "cut",
      frames: 0,
    });
  });

  test("a crossfade uses its length in frames", () => {
    expect(
      sceneJoin(sceneWith({ kind: "crossfade", durationSec: 0.5 })),
    ).toEqual({ transition: "crossfade", frames: FPS / 2 });
  });

  test("a fade through black maps to the Invoke transition name", () => {
    expect(
      sceneJoin(sceneWith({ kind: "fadeThroughBlack", durationSec: 1 }))
        .transition,
    ).toBe("fade_through_black");
  });
});

describe("transitionFrames", () => {
  test("a missing length gets half a second", () => {
    expect(transitionFrames(undefined)).toBe(FPS / 2);
  });

  test("a very short length grows to the minimum", () => {
    expect(transitionFrames(0.01)).toBe(MIN_TRANSITION_FRAMES);
  });

  test("a long length shrinks to the maximum", () => {
    expect(transitionFrames(5)).toBe(MAX_TRANSITION_FRAMES);
  });
});

describe("joinOverlapFrames", () => {
  test("a crossfade renders its frames extra at the head of the next clip", () => {
    expect(joinOverlapFrames({ transition: "crossfade", frames: 12 })).toBe(12);
  });

  test("a fade through black keeps both clip lengths", () => {
    expect(
      joinOverlapFrames({ transition: "fade_through_black", frames: 12 }),
    ).toBe(0);
  });

  test("a cut keeps both clip lengths", () => {
    expect(joinOverlapFrames({ transition: "cut", frames: 0 })).toBe(0);
  });
});
