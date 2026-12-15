import { describe, expect, test } from "bun:test";
import { pwaHeadTags, webManifest } from "./manifest";

describe("webManifest", () => {
  test("opens the editor when the installed app starts", () => {
    expect(webManifest()).toMatchObject({ start_url: "./app/", scope: "./" });
  });

  test("has a 192 and a 512 px icon, as install prompts require", () => {
    const { icons } = webManifest() as { icons: { sizes: string }[] };
    expect(icons.map((icon) => icon.sizes)).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
  });

  test("has a maskable icon", () => {
    const { icons } = webManifest() as { icons: { purpose: string }[] };
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
  });
});

describe("pwaHeadTags", () => {
  test("links the manifest from a page one level down", () => {
    expect(pwaHeadTags("../")).toContain(
      '<link rel="manifest" href="../manifest.webmanifest">',
    );
  });
});
