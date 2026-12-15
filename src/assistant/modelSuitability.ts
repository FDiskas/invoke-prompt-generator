/**
 * A model with the metadata its provider lists: Gemini gives token limits,
 * OpenAI gives a shutdown date once one is announced.
 */
export interface ModelInfo {
  id: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  /** ISO date, e.g. 2026-10-23. */
  shutdownDate?: string;
}

/** Why a model cannot write Segment Prompts well. */
export type ModelProblem =
  | "shutdownAnnounced"
  | "responsesApiOnly"
  | "outdated"
  | "noSystemInstruction"
  | "specialPurpose"
  | "smallOutput"
  | "smallContext";

export type ModelRating =
  | { tier: "recommended" }
  | { tier: "light" }
  | { tier: "unsuitable"; problem: ModelProblem };

export interface RatedModel extends ModelInfo {
  rating: ModelRating;
}

export type RateModel = (model: ModelInfo) => ModelRating;

const RECOMMENDED: ModelRating = { tier: "recommended" };
const LIGHT: ModelRating = { tier: "light" };

function unsuitable(problem: ModelProblem): ModelRating {
  return { tier: "unsuitable", problem };
}

/**
 * All Segments are written in one answer, so a long film needs a long answer.
 * The system prompt carries the H3 guides (about 10-15k tokens) before the Segments.
 */
const MIN_OUTPUT_TOKENS = 32_768;
const MIN_INPUT_TOKENS = 65_536;

/** Smaller models: good for short descriptions, weaker on long Segment Prompts. */
const LIGHT_MODEL = /(?:^|-)(?:mini|nano|lite)(?:-|$)|4o/;

/** Variants tuned for one field, such as medicine: not for writing films. */
const DOMAIN_VARIANT = /-(?:healthcare|medical)(?:-|$)/;

/** These answer only on the Responses API; the app uses Chat Completions. */
const OPENAI_RESPONSES_ONLY = /-pro(?:-|$)|codex|deep-research|computer-use/;
/** Small context or answer, or no system message or JSON mode. */
const OPENAI_OUTDATED =
  /^gpt-3\.5|^gpt-4(?:-\d{4})?$|^gpt-4-(?:32k|turbo|vision|\d{4}-preview)|-instruct|^o1-(?:mini|preview)/;

/** A fine-tuned model (ft:gpt-4.1-mini-2025-04-14:org::id) works like its base model. */
export function openAiBaseModel(id: string): string {
  return id.startsWith("ft:") ? (id.split(":")[1] ?? id) : id;
}

export function rateOpenAiModel({ id, shutdownDate }: ModelInfo): ModelRating {
  const baseModel = openAiBaseModel(id);
  if (shutdownDate) return unsuitable("shutdownAnnounced");
  if (OPENAI_RESPONSES_ONLY.test(baseModel)) {
    return unsuitable("responsesApiOnly");
  }
  if (OPENAI_OUTDATED.test(baseModel)) return unsuitable("outdated");
  if (DOMAIN_VARIANT.test(baseModel)) return unsuitable("specialPurpose");
  return LIGHT_MODEL.test(baseModel) ? LIGHT : RECOMMENDED;
}

/** Gemma 3 on the Gemini API refuses systemInstruction and JSON mode. */
const GEMINI_NO_SYSTEM_INSTRUCTION = /^gemma-3/;
const GEMINI_SPECIAL_PURPOSE =
  /robotics|computer-use|learnlm|aqa|deep-research/;

export function rateGeminiModel(model: ModelInfo): ModelRating {
  const { id, inputTokenLimit, outputTokenLimit } = model;
  if (GEMINI_NO_SYSTEM_INSTRUCTION.test(id)) {
    return unsuitable("noSystemInstruction");
  }
  if (GEMINI_SPECIAL_PURPOSE.test(id) || DOMAIN_VARIANT.test(id)) {
    return unsuitable("specialPurpose");
  }
  if (outputTokenLimit !== undefined && outputTokenLimit < MIN_OUTPUT_TOKENS) {
    return unsuitable("smallOutput");
  }
  if (inputTokenLimit !== undefined && inputTokenLimit < MIN_INPUT_TOKENS) {
    return unsuitable("smallContext");
  }
  return LIGHT_MODEL.test(id) ? LIGHT : RECOMMENDED;
}

const TIER_ORDER: Record<ModelRating["tier"], number> = {
  recommended: 0,
  light: 1,
  unsuitable: 2,
};

/** The first number in a model name is its generation: gpt-6.3-astra → 6.3, gemini-3.8-flash → 3.8. */
function generationOf(id: string): number {
  const match = /\d+(?:\.\d+)?/.exec(id);
  return match ? Number(match[0]) : 0;
}

/**
 * Rates every model and sorts them: recommended first, then light, then unsuitable;
 * newest generation first; an alias before its dated snapshots.
 */
export function rankModels(
  models: readonly ModelInfo[],
  rateModel: RateModel,
): RatedModel[] {
  return models
    .map((model) => ({ ...model, rating: rateModel(model) }))
    .sort(
      (first, second) =>
        TIER_ORDER[first.rating.tier] - TIER_ORDER[second.rating.tier] ||
        generationOf(second.id) - generationOf(first.id) ||
        first.id.localeCompare(second.id),
    );
}

/** The model picker shows these groups in this order. */
const MODEL_GROUP_KINDS = [
  "recommended",
  "light",
  "olderVersions",
  "unsuitable",
] as const;
export type ModelGroupKind = (typeof MODEL_GROUP_KINDS)[number];

export interface ModelGroup {
  kind: ModelGroupKind;
  models: RatedModel[];
}

/** A dated copy of a model: gpt-5.5-2026-04-23, gpt-4-0613, gemini-2.5-flash-001. */
const SNAPSHOT_SUFFIX = /-(?:\d{4}-\d{2}-\d{2}|\d{4}|\d{3})$/;

function groupOf(
  model: RatedModel,
  listedIds: ReadonlySet<string>,
): ModelGroupKind {
  if (model.rating.tier === "unsuitable") return "unsuitable";
  const alias = model.id.replace(SNAPSHOT_SUFFIX, "");
  const isSnapshotOfListedAlias = alias !== model.id && listedIds.has(alias);
  return isSnapshotOfListedAlias ? "olderVersions" : model.rating.tier;
}

/**
 * Splits ranked models into the picker's groups, keeping their order.
 * A dated snapshot goes to "olderVersions" only when its alias is listed too.
 */
export function groupModels(ranked: readonly RatedModel[]): ModelGroup[] {
  const listedIds = new Set(ranked.map((model) => model.id));
  return MODEL_GROUP_KINDS.map((kind) => ({
    kind,
    models: ranked.filter((model) => groupOf(model, listedIds) === kind),
  })).filter((group) => group.models.length > 0);
}
