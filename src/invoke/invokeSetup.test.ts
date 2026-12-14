import { describe, expect, test } from "bun:test";
import { createCharacter, createFilm, createLora } from "@/domain/factories";
import type { Film, InvokeModelIdentifier } from "@/domain/schema";
import {
  type ChosenModels,
  EMPTY_MODEL_CATALOG,
  type InvokeModelCatalog,
} from "./invokeModels";
import {
  blocksExport,
  checkInvokeSetup,
  type InvokeConnection,
} from "./invokeSetup";

function model(key: string, type = "main"): InvokeModelIdentifier {
  return { key, hash: `hash-${key}`, name: key, base: "minimax-h3", type };
}

const MAIN = model("h3");

/** A Film without Turbo, so only the check under test can report. */
function newFilm(): Film {
  return { ...createFilm("Test"), useTurboLora: false };
}

interface Setup {
  film?: Film;
  connection?: InvokeConnection;
  catalog?: Partial<InvokeModelCatalog>;
  chosen?: ChosenModels;
}

function codes({
  film = newFilm(),
  connection = "ready",
  catalog = { mainModels: [MAIN] },
  chosen = { main: MAIN },
}: Setup = {}): string[] {
  return checkInvokeSetup({
    film,
    connection,
    catalog: { ...EMPTY_MODEL_CATALOG, ...catalog },
    chosen,
  }).map((issue) => issue.code);
}

function referenceFilm(): Film {
  return { ...newFilm(), continuityMode: "reference" };
}

describe("checkInvokeSetup", () => {
  test("nothing is checked without an Invoke connection", () => {
    expect(codes({ connection: "off", chosen: {} })).toEqual([]);
  });

  test("a failed model list is one warning", () => {
    expect(codes({ connection: "failed" })).toEqual(["invokeUnreachable"]);
  });

  test("a complete frame chain setup has no warnings", () => {
    expect(codes()).toEqual([]);
  });

  test("a missing main model is reported", () => {
    expect(codes({ chosen: {} })).toEqual(["invokeNoMainModel"]);
  });

  test("reference mode without a Ref2VA transformer is reported", () => {
    expect(codes({ film: referenceFilm() })).toEqual([
      "invokeNoRef2vaTransformer",
    ]);
  });

  test("reference mode with a Ref2VA transformer has no warnings", () => {
    const transformer = model("ref2va");
    expect(
      codes({ film: referenceFilm(), chosen: { main: MAIN, transformer } }),
    ).toEqual([]);
  });

  test("the warning counts the Ref2VA transformers Invoke has", () => {
    const [issue] = checkInvokeSetup({
      film: referenceFilm(),
      connection: "ready",
      catalog: { ...EMPTY_MODEL_CATALOG, fl2vaTransformers: [model("fl2va")] },
      chosen: { main: MAIN },
    });
    expect(issue).toEqual({ code: "invokeNoRef2vaTransformer", available: 0 });
  });

  test("Turbo on without a Turbo LoRA is reported", () => {
    const film = { ...newFilm(), useTurboLora: true };
    expect(codes({ film })).toEqual(["invokeNoTurboLora"]);
  });

  test("a Character LoRA Invoke no longer has is reported", () => {
    const character = {
      ...createCharacter("Ana"),
      loras: [{ ...createLora("Face"), invokeModel: model("gone", "lora") }],
    };
    const film = { ...newFilm(), characters: [character] };
    expect(codes({ film })).toEqual(["invokeLoraMissing"]);
  });

  test("a LoRA not yet picked in Invoke is not reported", () => {
    const film = { ...newFilm(), loras: [createLora("Grain")] };
    expect(codes({ film })).toEqual([]);
  });

  test("an installed LoRA is not reported", () => {
    const grain = model("grain", "lora");
    const film = {
      ...newFilm(),
      loras: [{ ...createLora("Grain"), invokeModel: grain }],
    };
    expect(
      codes({ film, catalog: { mainModels: [MAIN], loras: [grain] } }),
    ).toEqual([]);
  });
});

describe("blocksExport", () => {
  test("a missing Ref2VA transformer blocks the export", () => {
    expect(
      blocksExport({ code: "invokeNoRef2vaTransformer", available: 1 }),
    ).toBe(true);
  });

  test("a missing main model does not block the export", () => {
    expect(blocksExport({ code: "invokeNoMainModel", available: 2 })).toBe(
      false,
    );
  });

  test("an unreachable Invoke does not block the export", () => {
    expect(blocksExport({ code: "invokeUnreachable" })).toBe(false);
  });
});
