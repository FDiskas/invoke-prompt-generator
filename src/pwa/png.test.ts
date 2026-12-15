import { describe, expect, test } from "bun:test";
import { inflateSync } from "node:zlib";
import { encodePng } from "./png";

const RED_PIXEL = {
  width: 1,
  height: 1,
  pixels: Uint8Array.of(255, 0, 0, 255),
};

describe("encodePng", () => {
  test("starts with the PNG signature", () => {
    expect([...encodePng(RED_PIXEL).subarray(0, 8)]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
  });

  test("writes width and height into IHDR", () => {
    const view = new DataView(
      encodePng({ width: 3, height: 2, pixels: new Uint8Array(24) }).buffer,
    );
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([3, 2]);
  });

  test("stores each row behind a filter byte", () => {
    const png = encodePng(RED_PIXEL);
    const idatLength = new DataView(png.buffer).getUint32(33);
    const pixelData = inflateSync(png.subarray(41, 41 + idatLength));
    expect([...pixelData]).toEqual([0, 255, 0, 0, 255]);
  });

  test("rejects pixel data of the wrong length", () => {
    expect(() =>
      encodePng({ width: 2, height: 2, pixels: new Uint8Array(4) }),
    ).toThrow();
  });
});
