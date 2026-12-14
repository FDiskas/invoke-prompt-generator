import type { ContinuityMode, InvokeModelIdentifier } from "@/domain/schema";

/** The MiniMax H3 models an Invoke install has, by the role they play in a workflow. */
export interface InvokeModelCatalog {
  /** Diffusers main models: the "Model" field of the model loader. */
  mainModels: InvokeModelIdentifier[];
  /** Single-file transformers of the FL2VA task: frame chain mode. */
  fl2vaTransformers: InvokeModelIdentifier[];
  /** Single-file transformers of the Ref2VA task: reference mode needs one. */
  ref2vaTransformers: InvokeModelIdentifier[];
  /** Single-file transformers Invoke has no task variant for: offered in both modes, never guessed. */
  otherTransformers: InvokeModelIdentifier[];
  /** Single-file Qwen3-VL encoders: the optional "Text encoder" field (slim installs need one). */
  textEncoders: InvokeModelIdentifier[];
  loras: InvokeModelIdentifier[];
}

export const EMPTY_MODEL_CATALOG: InvokeModelCatalog = {
  mainModels: [],
  fl2vaTransformers: [],
  ref2vaTransformers: [],
  otherTransformers: [],
  textEncoders: [],
  loras: [],
};

/** One model record as `GET /api/v2/models/` lists it. */
export interface ListedModel extends InvokeModelIdentifier {
  format?: string;
  /** The task a MiniMax H3 transformer was trained for: "fl2va" or "ref2va". */
  variant?: string | null;
}

const TEXT_ENCODER_TYPE = /qwen3.?vl|text.?encoder/i;
const MINIMAX_H3_BASE = "minimaxh3";

function isMiniMaxH3(model: ListedModel): boolean {
  return model.base
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .includes(MINIMAX_H3_BASE);
}

function identifier({
  key,
  hash,
  name,
  base,
  type,
}: ListedModel): InvokeModelIdentifier {
  return { key, hash, name, base, type };
}

function byName(a: InvokeModelIdentifier, b: InvokeModelIdentifier): number {
  return a.name.localeCompare(b.name);
}

/** Sorts the MiniMax H3 models of an Invoke install by the loader field or chain they fit. */
export function catalogOf(models: readonly ListedModel[]): InvokeModelCatalog {
  const h3 = models.filter(isMiniMaxH3);
  const ofKind = (keep: (model: ListedModel) => boolean) =>
    h3.filter(keep).map(identifier).sort(byName);
  const isMain = (model: ListedModel) => model.type === "main";
  const isTransformer = (model: ListedModel) =>
    isMain(model) && model.format === "checkpoint";
  const variantOf = (model: ListedModel) => model.variant?.toLowerCase();
  return {
    mainModels: ofKind((model) => isMain(model) && !isTransformer(model)),
    fl2vaTransformers: ofKind(
      (model) => isTransformer(model) && variantOf(model) === "fl2va",
    ),
    ref2vaTransformers: ofKind(
      (model) => isTransformer(model) && variantOf(model) === "ref2va",
    ),
    otherTransformers: ofKind(
      (model) =>
        isTransformer(model) &&
        variantOf(model) !== "fl2va" &&
        variantOf(model) !== "ref2va",
    ),
    textEncoders: ofKind((model) => TEXT_ENCODER_TYPE.test(model.type)),
    loras: ofKind((model) => model.type === "lora"),
  };
}

/** A stored model choice that keeps the part inside the main model folder instead of a single file. */
export const MODEL_FOLDER = "folder";

/** Model keys the user picked in Settings; an empty key means "choose for me". */
export interface ModelChoice {
  mainModelKey: string;
  /** A key, "" for automatic, or {@link MODEL_FOLDER}. */
  fl2vaTransformerKey: string;
  ref2vaTransformerKey: string;
  /** A key, "" for automatic, or {@link MODEL_FOLDER}. */
  textEncoderKey: string;
  turboLoraKey: string;
}

export const AUTOMATIC_CHOICE: ModelChoice = {
  mainModelKey: "",
  fl2vaTransformerKey: "",
  ref2vaTransformerKey: "",
  textEncoderKey: "",
  turboLoraKey: "",
};

export interface ChosenModels {
  main?: InvokeModelIdentifier;
  transformer?: InvokeModelIdentifier;
  textEncoder?: InvokeModelIdentifier;
  turboLora?: InvokeModelIdentifier;
}

const TURBO_NAME = /turbo/i;

function byKey(
  models: readonly InvokeModelIdentifier[],
  key: string,
): InvokeModelIdentifier | undefined {
  return key ? models.find((model) => model.key === key) : undefined;
}

/** The only model when there is exactly one; with several, the user must pick. */
function onlyModel(
  models: readonly InvokeModelIdentifier[],
): InvokeModelIdentifier | undefined {
  return models.length === 1 ? models[0] : undefined;
}

/** The transformers a Continuity Mode can run with: its own task variant first, then unknown ones. */
export function transformersFor(
  catalog: InvokeModelCatalog,
  mode: ContinuityMode,
): InvokeModelIdentifier[] {
  const ownVariant =
    mode === "reference"
      ? catalog.ref2vaTransformers
      : catalog.fl2vaTransformers;
  return [...ownVariant, ...catalog.otherTransformers];
}

function chooseTransformer(
  catalog: InvokeModelCatalog,
  choice: ModelChoice,
  mode: ContinuityMode,
): InvokeModelIdentifier | undefined {
  const key =
    mode === "reference"
      ? choice.ref2vaTransformerKey
      : choice.fl2vaTransformerKey;
  if (key === MODEL_FOLDER) {
    return undefined;
  }
  const ownVariant =
    mode === "reference"
      ? catalog.ref2vaTransformers
      : catalog.fl2vaTransformers;
  return byKey(transformersFor(catalog, mode), key) ?? onlyModel(ownVariant);
}

function chooseTextEncoder(
  catalog: InvokeModelCatalog,
  choice: ModelChoice,
): InvokeModelIdentifier | undefined {
  if (choice.textEncoderKey === MODEL_FOLDER) {
    return undefined;
  }
  return (
    byKey(catalog.textEncoders, choice.textEncoderKey) ??
    onlyModel(catalog.textEncoders)
  );
}

/**
 * Models to put in the workflow: the user's pick, else a safe guess. The guess is the only main
 * model, the only transformer of the task the Continuity Mode runs (FL2VA for frame chain, Ref2VA
 * for reference), the only text encoder and a LoRA named "turbo". Invoke stops a run whose
 * transformer task does not match its conditioning, and a slim H3 install has no text encoder or
 * transformer of its own.
 */
export function chooseModels(
  catalog: InvokeModelCatalog,
  choice: ModelChoice,
  mode: ContinuityMode,
): ChosenModels {
  return {
    main:
      byKey(catalog.mainModels, choice.mainModelKey) ??
      onlyModel(catalog.mainModels),
    transformer: chooseTransformer(catalog, choice, mode),
    textEncoder: chooseTextEncoder(catalog, choice),
    turboLora:
      byKey(catalog.loras, choice.turboLoraKey) ??
      catalog.loras.find((lora) => TURBO_NAME.test(lora.name)),
  };
}
