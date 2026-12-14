import { describe, expect, test } from "bun:test";
import type { ContinuityMode, InvokeModelIdentifier } from "@/domain/schema";
import {
  AUTOMATIC_CHOICE,
  catalogOf,
  type ChosenModels,
  chooseModels,
  EMPTY_MODEL_CATALOG,
  MODEL_FOLDER,
  type InvokeModelCatalog,
  type ListedModel,
  type ModelChoice,
} from "./invokeModels";

function model(key: string, name = key): InvokeModelIdentifier {
  return { key, hash: `hash-${key}`, name, base: "minimax-h3", type: "main" };
}

const NO_CHOICE = AUTOMATIC_CHOICE;

function catalog(models: Partial<InvokeModelCatalog>): InvokeModelCatalog {
  return { ...EMPTY_MODEL_CATALOG, ...models };
}

function pick(
  models: InvokeModelCatalog,
  choice: ModelChoice,
  mode: ContinuityMode = "frameChain",
): ChosenModels {
  return chooseModels(models, choice, mode);
}

describe("chooseModels", () => {
  test("the only main model is chosen without asking", () => {
    const chosen = pick(catalog({ mainModels: [model("h3")] }), NO_CHOICE);
    expect(chosen.main?.key).toBe("h3");
  });

  test("with several main models nothing is guessed", () => {
    const chosen = pick(
      catalog({ mainModels: [model("a"), model("b")] }),
      NO_CHOICE,
    );
    expect(chosen.main).toBeUndefined();
  });

  test("the user's pick wins over the guess", () => {
    const chosen = pick(catalog({ mainModels: [model("a"), model("b")] }), {
      ...NO_CHOICE,
      mainModelKey: "b",
    });
    expect(chosen.main?.key).toBe("b");
  });

  test("a LoRA named turbo is found", () => {
    const chosen = pick(
      catalog({
        loras: [model("style", "Film grain"), model("t", "H3 Turbo 6-step")],
      }),
      NO_CHOICE,
    );
    expect(chosen.turboLora?.key).toBe("t");
  });

  test("frame chain guesses the only FL2VA transformer", () => {
    const chosen = pick(
      catalog({ fl2vaTransformers: [model("fl2va")] }),
      NO_CHOICE,
    );
    expect(chosen.transformer?.key).toBe("fl2va");
  });

  test("reference mode guesses the only Ref2VA transformer", () => {
    const chosen = pick(
      catalog({
        fl2vaTransformers: [model("fl2va")],
        ref2vaTransformers: [model("ref2va")],
      }),
      NO_CHOICE,
      "reference",
    );
    expect(chosen.transformer?.key).toBe("ref2va");
  });

  test("reference mode never takes an FL2VA transformer", () => {
    const chosen = pick(
      catalog({ fl2vaTransformers: [model("fl2va")] }),
      { ...NO_CHOICE, ref2vaTransformerKey: "fl2va" },
      "reference",
    );
    expect(chosen.transformer).toBeUndefined();
  });

  test("frame chain never takes a Ref2VA transformer", () => {
    const chosen = pick(catalog({ ref2vaTransformers: [model("ref2va")] }), {
      ...NO_CHOICE,
      fl2vaTransformerKey: "ref2va",
    });
    expect(chosen.transformer).toBeUndefined();
  });

  test("a transformer without a task variant is never guessed", () => {
    const chosen = pick(
      catalog({ otherTransformers: [model("unknown")] }),
      NO_CHOICE,
      "reference",
    );
    expect(chosen.transformer).toBeUndefined();
  });

  test("a transformer without a task variant can be picked", () => {
    const chosen = pick(
      catalog({ otherTransformers: [model("unknown")] }),
      { ...NO_CHOICE, ref2vaTransformerKey: "unknown" },
      "reference",
    );
    expect(chosen.transformer?.key).toBe("unknown");
  });

  test("the model folder choice keeps the folder transformer", () => {
    const chosen = pick(catalog({ fl2vaTransformers: [model("fl2va")] }), {
      ...NO_CHOICE,
      fl2vaTransformerKey: MODEL_FOLDER,
    });
    expect(chosen.transformer).toBeUndefined();
  });

  test("the model folder choice keeps the folder text encoder", () => {
    const chosen = pick(catalog({ textEncoders: [model("qwen3vl")] }), {
      ...NO_CHOICE,
      textEncoderKey: MODEL_FOLDER,
    });
    expect(chosen.textEncoder).toBeUndefined();
  });

  test("a pick that Invoke no longer has falls back to the guess", () => {
    const chosen = pick(catalog({ mainModels: [model("h3")] }), {
      ...NO_CHOICE,
      mainModelKey: "gone",
    });
    expect(chosen.main?.key).toBe("h3");
  });

  test("the only text encoder is chosen without asking", () => {
    const chosen = pick(
      catalog({ textEncoders: [model("qwen3vl")] }),
      NO_CHOICE,
    );
    expect(chosen.textEncoder?.key).toBe("qwen3vl");
  });

  test("with several text encoders nothing is guessed", () => {
    const chosen = pick(
      catalog({ textEncoders: [model("int8"), model("bf16")] }),
      NO_CHOICE,
    );
    expect(chosen.textEncoder).toBeUndefined();
  });

  test("the user's text encoder pick is used", () => {
    const chosen = pick(
      catalog({ textEncoders: [model("int8"), model("bf16")] }),
      { ...NO_CHOICE, textEncoderKey: "bf16" },
    );
    expect(chosen.textEncoder?.key).toBe("bf16");
  });
});

function listed(
  key: string,
  type: string,
  extra: Partial<ListedModel> = {},
): ListedModel {
  return {
    key,
    hash: `hash-${key}`,
    name: key,
    base: "minimax-h3",
    type,
    ...extra,
  };
}

describe("catalogOf", () => {
  test("a diffusers main model is a main model", () => {
    const sorted = catalogOf([listed("h3", "main", { format: "diffusers" })]);
    expect(sorted.mainModels.map((m) => m.key)).toEqual(["h3"]);
  });

  test("a single-file FL2VA main model is an FL2VA transformer", () => {
    const sorted = catalogOf([
      listed("fl2va", "main", { format: "checkpoint", variant: "fl2va" }),
    ]);
    expect(sorted.fl2vaTransformers.map((m) => m.key)).toEqual(["fl2va"]);
  });

  test("a single-file Ref2VA main model is a Ref2VA transformer", () => {
    const sorted = catalogOf([
      listed("ref2va", "main", { format: "checkpoint", variant: "ref2va" }),
    ]);
    expect(sorted.ref2vaTransformers.map((m) => m.key)).toEqual(["ref2va"]);
  });

  test("a single-file main model without a variant is another transformer", () => {
    const sorted = catalogOf([
      listed("int8", "main", { format: "checkpoint", variant: null }),
    ]);
    expect(sorted.otherTransformers.map((m) => m.key)).toEqual(["int8"]);
  });

  test("a diffusers main model with a variant stays a main model", () => {
    const sorted = catalogOf([
      listed("h3", "main", { format: "diffusers", variant: "fl2va" }),
    ]);
    expect(sorted.mainModels.map((m) => m.key)).toEqual(["h3"]);
  });

  test("a Qwen3-VL encoder is a text encoder", () => {
    const sorted = catalogOf([
      listed("int8", "qwen3_vl_encoder", { format: "checkpoint" }),
    ]);
    expect(sorted.textEncoders.map((m) => m.key)).toEqual(["int8"]);
  });

  test("a text encoder is never offered as a transformer", () => {
    const sorted = catalogOf([
      listed("int8", "qwen3_vl_encoder", { format: "checkpoint" }),
    ]);
    expect(sorted.otherTransformers).toEqual([]);
  });

  test("a LoRA is a LoRA", () => {
    const sorted = catalogOf([listed("turbo", "lora")]);
    expect(sorted.loras.map((m) => m.key)).toEqual(["turbo"]);
  });

  test("models of other bases are left out", () => {
    const sorted = catalogOf([
      listed("flux", "main", { base: "flux", format: "diffusers" }),
      listed("t5", "t5_encoder", { base: "any" }),
    ]);
    expect(sorted).toEqual(EMPTY_MODEL_CATALOG);
  });

  test("models are sorted by name", () => {
    const sorted = catalogOf([listed("b", "lora"), listed("a", "lora")]);
    expect(sorted.loras.map((m) => m.key)).toEqual(["a", "b"]);
  });

  test("the identifier keeps only the workflow fields", () => {
    const [h3] = catalogOf([
      listed("h3", "main", { format: "diffusers", variant: "fl2va" }),
    ]).mainModels;
    expect(Object.keys(h3 ?? {}).sort()).toEqual([
      "base",
      "hash",
      "key",
      "name",
      "type",
    ]);
  });
});
