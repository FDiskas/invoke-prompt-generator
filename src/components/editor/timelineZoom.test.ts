import { describe, expect, test } from "bun:test";
import {
  clampZoom,
  fitZoom,
  forgetZoom,
  MAX_PIXELS_PER_SECOND,
  MIN_PIXELS_PER_SECOND,
  storedZoom,
  storeZoom,
} from "./timelineZoom";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

describe("clampZoom", () => {
  test("keeps a zoom inside the limits", () => {
    expect(clampZoom(50)).toBe(50);
  });

  test("raises a zoom below the minimum", () => {
    expect(clampZoom(0.5)).toBe(MIN_PIXELS_PER_SECOND);
  });

  test("lowers a zoom above the maximum", () => {
    expect(clampZoom(1000)).toBe(MAX_PIXELS_PER_SECOND);
  });
});

describe("fitZoom", () => {
  test("fills the width with the film", () => {
    expect(fitZoom(1200, 12)).toBe(100);
  });

  test("keeps a very short film inside the maximum", () => {
    expect(fitZoom(1200, 1)).toBe(MAX_PIXELS_PER_SECOND);
  });

  test("gives no zoom for an empty film", () => {
    expect(fitZoom(1200, 0)).toBeUndefined();
  });

  test("gives no zoom for a hidden timeline", () => {
    expect(fitZoom(0, 12)).toBeUndefined();
  });
});

describe("stored zoom", () => {
  test("reads back the zoom of a film", () => {
    const storage = memoryStorage();
    storeZoom("film-1", 42, storage);
    expect(storedZoom("film-1", storage)).toBe(42);
  });

  test("keeps the zoom of each film apart", () => {
    const storage = memoryStorage();
    storeZoom("film-1", 42, storage);
    expect(storedZoom("film-2", storage)).toBeUndefined();
  });

  test("ignores a value that is not a number", () => {
    const storage = memoryStorage();
    storage.setItem("editor.timelineZoom.film-1", "wide");
    expect(storedZoom("film-1", storage)).toBeUndefined();
  });

  test("forgets the zoom", () => {
    const storage = memoryStorage();
    storeZoom("film-1", 42, storage);
    forgetZoom("film-1", storage);
    expect(storedZoom("film-1", storage)).toBeUndefined();
  });
});
