import { describe, expect, test } from "bun:test";
import { ICON_BACKGROUND, renderAppIcon } from "./appIcon";

const SIZE = 64;

function pixelAt(x: number, y: number): number[] {
  const { pixels } = renderAppIcon({ size: SIZE, contentScale: 1 });
  const offset = (y * SIZE + x) * 4;
  return [...pixels.subarray(offset, offset + 4)];
}

describe("renderAppIcon", () => {
  test("is opaque background in the corner", () => {
    expect(pixelAt(0, 0)).toEqual([...ICON_BACKGROUND, 255]);
  });

  test("draws the rose board below the play triangle", () => {
    expect(pixelAt(8, 50)).toEqual([225, 29, 72, 255]);
  });

  test("draws the white play triangle in the board", () => {
    expect(pixelAt(30, 41)).toEqual([255, 255, 255, 255]);
  });
});
