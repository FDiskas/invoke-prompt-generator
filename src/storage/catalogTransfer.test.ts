import { describe, expect, test } from "bun:test";
import { createLora } from "@/domain/factories";
import { filmWithScenes, updateScene } from "@/domain/testFilm";
import {
  asImportedCopy,
  base64ToBytes,
  bytesToBase64,
  createCatalogFile,
  parseCatalogFile,
} from "./catalogTransfer";
import type { StoredImage } from "./database";

const LORA_MODEL = {
  key: "k",
  hash: "h",
  name: "n",
  base: "minimax-h3",
  type: "lora",
};

function image(id: string): StoredImage {
  return {
    id,
    name: `${id}.png`,
    mimeType: "image/png",
    blob: new Blob([new Uint8Array([1, 2, 3])]),
    invokeImageName: "x",
  };
}

describe("catalog transfer", () => {
  test("base64 round trip keeps bytes", () => {
    const bytes = new Uint8Array([0, 127, 128, 255]);
    expect([...base64ToBytes(bytesToBase64(bytes))]).toEqual([...bytes]);
  });

  test("export drops Invoke LoRA identifiers", async () => {
    const film = {
      ...filmWithScenes([5]),
      loras: [{ ...createLora("style"), invokeModel: LORA_MODEL }],
    };
    const file = await createCatalogFile([film], []);
    expect(file.films[0]?.loras[0]?.invokeModel).toBeUndefined();
  });

  test("export includes only images the Films use", async () => {
    const film = updateScene(filmWithScenes([5]), 0, { startImageId: "used" });
    const file = await createCatalogFile(
      [film],
      [image("used"), image("unused")],
    );
    expect(file.images.map((exported) => exported.id)).toEqual(["used"]);
  });

  test("export never carries the Invoke image name", async () => {
    const film = updateScene(filmWithScenes([5]), 0, { startImageId: "used" });
    const file = await createCatalogFile([film], [image("used")]);
    expect(JSON.stringify(file)).not.toContain("invokeImageName");
  });

  test("import restores Films from an exported file", async () => {
    const film = filmWithScenes([5, 6]);
    const file = await createCatalogFile([film], []);
    expect(parseCatalogFile(JSON.parse(JSON.stringify(file))).films[0]).toEqual(
      film,
    );
  });

  test("import rejects a file that is not a catalog", () => {
    expect(() => parseCatalogFile({ format: "other" })).toThrow();
  });

  test("an imported copy gets a new id", () => {
    const film = filmWithScenes([5]);
    expect(asImportedCopy(film, "(copy)").id).not.toBe(film.id);
  });
});
