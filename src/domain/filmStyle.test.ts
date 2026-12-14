import { describe, expect, test } from "bun:test";
import { isStylePreset, sceneStyle } from "./filmStyle";

describe("sceneStyle", () => {
  test("a Scene without its own Style uses the Film Style", () => {
    expect(sceneStyle({ style: "Anime style" }, {})).toBe("Anime style");
  });

  test("a Scene Style replaces the Film Style", () => {
    expect(
      sceneStyle(
        { style: "Anime style" },
        { style: "Vintage film, 16mm grain" },
      ),
    ).toBe("Vintage film, 16mm grain");
  });

  test("an empty Scene Style turns the Film Style off", () => {
    expect(sceneStyle({ style: "Anime style" }, { style: "" })).toBe("");
  });

  test("a Film without a Style gives no Style", () => {
    expect(sceneStyle({}, {})).toBe("");
  });

  test("surrounding spaces are removed", () => {
    expect(sceneStyle({ style: "  Neo-noir  " }, {})).toBe("Neo-noir");
  });
});

describe("isStylePreset", () => {
  test("knows a preset", () => {
    expect(isStylePreset("2D-animated")).toBe(true);
  });

  test("a custom Style is not a preset", () => {
    expect(isStylePreset("Neo-noir")).toBe(false);
  });
});
