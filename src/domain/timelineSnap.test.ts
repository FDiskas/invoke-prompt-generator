import { describe, expect, test } from "bun:test";
import {
  gridSecondsFor,
  type SnapOptions,
  snapMoveStart,
  snapTime,
} from "./timelineSnap";

const OPTIONS: SnapOptions = {
  points: [0, 4, 10],
  thresholdSec: 0.5,
  gridSec: 1,
};

describe("timeline snapping", () => {
  test("a time near an edge snaps to it", () => {
    expect(snapTime(4.3, OPTIONS)).toBe(4);
  });

  test("a time far from edges snaps to the grid", () => {
    expect(snapTime(6.4, OPTIONS)).toBe(6);
  });

  test("a moving item snaps by its end when the end is closer", () => {
    expect(snapMoveStart(1.7, 2, OPTIONS)).toBe(2);
  });

  test("a moving item snaps by its start when the start is closer", () => {
    expect(snapMoveStart(4.1, 2, OPTIONS)).toBe(4);
  });

  test("the grid gets finer when zoomed in", () => {
    expect(gridSecondsFor(100)).toBeLessThan(gridSecondsFor(10));
  });
});
