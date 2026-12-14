import { describe, expect, test } from "bun:test";
import {
  MAX_GENERATED_FRAMES,
  MIN_GENERATED_FRAMES,
  snapUpToFrameGrid,
} from "./timing";

describe("snapUpToFrameGrid", () => {
  test("keeps a value that is already on the grid", () => {
    expect(snapUpToFrameGrid(124)).toBe(124);
  });

  test("rounds up to the next 17n+5 value", () => {
    expect(snapUpToFrameGrid(125)).toBe(141);
  });

  test("raises short clips to the H3 minimum", () => {
    expect(snapUpToFrameGrid(1)).toBe(MIN_GENERATED_FRAMES);
  });

  test("accepts the H3 maximum", () => {
    expect(snapUpToFrameGrid(MAX_GENERATED_FRAMES)).toBe(MAX_GENERATED_FRAMES);
  });

  test("rejects more frames than H3 renders", () => {
    expect(() => snapUpToFrameGrid(MAX_GENERATED_FRAMES + 1)).toThrow(
      RangeError,
    );
  });
});
