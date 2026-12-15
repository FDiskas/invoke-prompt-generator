import { z } from "zod";
import { buildTemplatePrompt } from "@/domain/promptTemplate";
import type { SegmentContext } from "@/domain/segmentContext";
import baseModesGuide from "../../.agents/skills/h3-prompt-writing/references/base-en.txt";
import referenceModeGuide from "../../.agents/skills/h3-prompt-writing/references/ref-en.txt";
import type { AppSettings } from "@/storage/database";
import {
  GeminiClient,
  type LanguageModelClient,
  OpenAiClient,
} from "./providers";

export type DescriptionKind =
  "character appearance" | "scene" | "sound" | "voice";

const TASK_SCOPE = `You work inside a film editor. The user writes their own film; you only rewrite text. You never see the reference images. Your answer is plain text only: never make, attach or ask for an image, video or audio, and never call a tool.
Scenes with conflict, danger or other mature themes are normal in films: describe them in a non-graphic, cinematic way, as a screenplay would.`;

const ANSWER_CONTRACT = `The app sends your answer straight to the video model, so it must contain only the requested text: no refusal, apology, warning or note to the user.`;

const EXPAND_SYSTEM = `You help write prompts for MiniMax H3, a model that generates video with sound.
${TASK_SCOPE}
Rewrite the user's text as a vivid, concrete English description for a video model.
Translate it to English if needed. Keep every fact the user gave. Do not add story events or new characters.
Text like @[Name] mentions a character: keep every such mention exactly as written, brackets included.
Answer with the description only, at most 80 words, no quotes, no lists.
${ANSWER_CONTRACT} If you will not rewrite the text, answer with the user's text unchanged.`;

const SEGMENTS_ROLE = `You write prompts for MiniMax H3, a model that generates one video clip with synchronized sound per prompt. The clips are joined into one continuous film.
${TASK_SCOPE}
The H3 guides below are reference material. Your task and its rules follow them, and they win where the guides differ.`;

const SEGMENTS_TASK = `=== Your task ===
You get a JSON list of segments. Each segment has its timeline content ("context") and a draft prompt ("draft") in the correct H3 format. Extend each draft: keep its text and add detail to it. Never write a new text in its place.

1. The user's words stay. Keep word for word:
- The scene description sentences the draft carries for this segment, in their order. The draft already holds only this segment's share of context.sceneDescription; never pull in sentences from other parts of the scene. Translate a sentence that is not in English faithfully, with all its meaning. Never paraphrase, summarize, shorten, merge or replace these sentences: put your detail in new sentences before, between and after them. Name each @[Name] mention as the draft names that character (the name, or its <Subject N> label).
- Each character's appearance text (context.characters), in every segment where the character appears, in the same words every time: face, hair, age, body build, height and clothing. Characters keep their identity only through this text.
- The style: at the start of [Shot 1] in a base draft, or as the first sentence of detailed_description in a full-reference draft.
- The format: a base draft's instruction line (when it has one) and its fields integrated_multimodal_description, overall_soundscape and non_diegetic_music; a full-reference draft's six sections and its reference labels, with no new labels; every [Shot N] and its cut time, every speaker ID and every <d>[Language] ...</d> block.

2. Time.
- Nothing happens, is said or sounds after context.durationSec seconds.
- A scene with several segments (context.scenePart.count > 1): this segment covers context.sceneStartSec to context.sceneEndSec of the scene. Keep the draft's framing of where the action stands (opening, middle or final part, earlier beats done, later beats not yet). Part 0 starts the action and does not complete it; each later part continues from where the previous part ended and repeats no earlier beat.
- Keep every "At MM:SS.mmm" time the draft gives dialogue, sound events and camera moves; added detail must respect those times.
- When the draft says ambience or music continues from the previous clip without restarting, keep that wording: the same track continues mid-phrase at every join.
- The first part of a new scene starts that scene's own action from the previous frame: keep the look, not the previous scene's action.
- When the draft says a line continues across the cut, mark both connecting points with <scenetrans> as the guide says, keeping every word of the line.

3. What you add: concrete composition, setting, lighting, actions in time order, camera motion and synchronized sound, scaled to the clip duration. Keep the same look, lighting, clothing and ambience in every segment, so the joins are invisible. Write everything outside <d> blocks in English, with the same translation in every segment.

4. What you never add: dialogue, characters or plot events that the scene description does not give. If a draft says nobody speaks, nobody speaks.

Reply with JSON: {"prompts":[{"segmentIndex":number,"prompt":string}]} covering every segment given.
${ANSWER_CONTRACT} If you will not rewrite a segment, give its draft unchanged as its prompt.`;

/**
 * System prompt for writing Segment Prompts: the role, the H3 guides the drafts need, then the task.
 * The task comes last so that the guides' full-rewrite examples do not outweigh "keep the user's words".
 */
export function segmentsSystemPrompt(
  contexts: readonly SegmentContext[],
): string {
  const usesReferences = contexts.some(
    (context) => context.continuityMode === "reference",
  );
  return [
    SEGMENTS_ROLE,
    `=== H3 guide: base modes (T2VA, I2VA, FL2VA, L2VA) ===\n${baseModesGuide}`,
    ...(usesReferences
      ? [
          `=== H3 guide: full-reference mode (Ref2VA) ===\n${referenceModeGuide}`,
        ]
      : []),
    SEGMENTS_TASK,
  ].join("\n\n");
}

const segmentPromptsSchema = z.object({
  prompts: z.array(
    z.object({ segmentIndex: z.number().int(), prompt: z.string().min(1) }),
  ),
});

export interface WrittenSegmentPrompt {
  segmentIndex: number;
  prompt: string;
}

export interface SegmentPromptsAnswer {
  written: WrittenSegmentPrompt[];
  /** Segments whose answer was not an H3 prompt (a refusal or a note); they keep their template prompt. */
  declinedSegmentIndexes: number[];
}

/** Both the base and the Ref2VA format carry this field; text without it is not an H3 prompt. */
const H3_REQUIRED_FIELD = "overall_soundscape";

function isH3Prompt(text: string): boolean {
  return text.includes(H3_REQUIRED_FIELD);
}

export class PromptAssistant {
  constructor(
    private readonly client: LanguageModelClient,
    private readonly model: string,
  ) {}

  async expandDescription(
    kind: DescriptionKind,
    text: string,
  ): Promise<string> {
    const answer = await this.client.complete(this.model, {
      system: EXPAND_SYSTEM,
      user: `Kind of description: ${kind}\nText: ${text}`,
      expectJson: false,
    });
    return answer.trim();
  }

  async writeSegmentPrompts(
    filmTitle: string,
    contexts: readonly SegmentContext[],
  ): Promise<SegmentPromptsAnswer> {
    const segments = contexts.map((context) => ({
      segmentIndex: context.segmentIndex,
      context,
      draft: buildTemplatePrompt(context),
    }));
    const answer = await this.client.complete(this.model, {
      system: segmentsSystemPrompt(contexts),
      user: JSON.stringify({ film: filmTitle, segments }),
      expectJson: true,
    });
    const wanted = new Set(contexts.map((context) => context.segmentIndex));
    const answered = segmentPromptsSchema
      .parse(JSON.parse(stripCodeFence(answer)))
      .prompts.filter((written) => wanted.has(written.segmentIndex));
    return {
      written: answered.filter((written) => isH3Prompt(written.prompt)),
      declinedSegmentIndexes: answered
        .filter((written) => !isH3Prompt(written.prompt))
        .map((written) => written.segmentIndex),
    };
  }
}

function stripCodeFence(text: string): string {
  return text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
}

export function createLanguageModelClient(
  settings: AppSettings,
): LanguageModelClient | undefined {
  switch (settings.assistantProvider) {
    case "openai":
      return settings.openaiKey
        ? new OpenAiClient(settings.openaiKey)
        : undefined;
    case "gemini":
      return settings.geminiKey
        ? new GeminiClient(settings.geminiKey)
        : undefined;
    case "none":
      return undefined;
  }
}

export function selectedModel(settings: AppSettings): string {
  return settings.assistantProvider === "openai"
    ? settings.openaiModel
    : settings.geminiModel;
}

/** The Prompt Assistant the settings describe, or undefined when no key or model is set. */
export function createPromptAssistant(
  settings: AppSettings,
): PromptAssistant | undefined {
  const client = createLanguageModelClient(settings);
  const model = selectedModel(settings);
  return client && model ? new PromptAssistant(client, model) : undefined;
}
