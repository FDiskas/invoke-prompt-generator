import { describe, expect, test } from "bun:test";
import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_PATH,
  OG_IMAGE_WIDTH,
  renderOgImage,
} from "./ogImage";

describe("renderOgImage", () => {
  test("draws a 1200x630 opaque image", () => {
    const image = renderOgImage();
    expect([image.width, image.height]).toEqual([
      OG_IMAGE_WIDTH,
      OG_IMAGE_HEIGHT,
    ]);
    expect(image.pixels.length).toBe(OG_IMAGE_WIDTH * OG_IMAGE_HEIGHT * 4);
    expect(image.pixels[3]).toBe(255);
  });

  test("is written at the site root", () => {
    expect(OG_IMAGE_PATH).toBe("og-image.png");
  });
});
