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

const SEGMENTS_RULES = `You write prompts for MiniMax H3, a model that generates one video clip with synchronized sound per prompt.
The clips are joined into one continuous film.
${TASK_SCOPE}
You get a JSON list of segments. Each segment has its timeline content ("context") and a draft prompt ("draft") that already has the correct H3 structure for its mode.
For each segment, rewrite the draft into a richer H3 prompt that follows the guides below. Rules:
- Keep the draft's format. A base draft keeps its instruction line (when it has one) and the fields integrated_multimodal_description, overall_soundscape and non_diegetic_music. A full-reference draft keeps its six sections and uses every reference label exactly as the draft defines it; do not add labels.
- Keep every [Shot N] and its cut time, every speaker ID, and every <d>[Language] ...</d> block word for word.
- Fit everything into the clip: no action, line or sound after context.durationSec seconds.
- When the draft says a line continues across the cut, mark both connecting points with <scenetrans> as the guide says, keeping every word of the line.
- Write everything outside <d> blocks in English: translate tones, sound and music descriptions, appearance and scene text that the user wrote in another language. Use the same translation of an appearance in every segment.
- Keep the style word for word: at the start of [Shot 1] in a base draft, or as the first sentence of detailed_description in a full-reference draft.
- The scene description (context.sceneDescription) is the backbone of its scene. Every action, mood and detail it states must appear in the prompts of that scene, in its order, in English. When the scene has several segments (context.scenePart.count > 1), split its action over them by time: part 0 starts it, each later part continues from where the previous part ended and does not repeat it. Add detail around it; never drop or contradict it.
- In context.sceneDescription, @[Name] mentions a character. The draft already writes each mention as that character is named in the draft (the name, or its <Subject N> label); keep that naming.
- Characters keep their identity only through what each prompt says. In every segment where a character appears (context.characters), state every fact of their appearance text, in the same words in every segment: face, hair, age, body build, height and clothing. Never shorten, soften or replace it, and never let a later segment describe them differently.
- Add concrete detail about composition, appearance, setting, lighting, actions in time order, camera motion and synchronized sound, scaled to the clip duration.
- Keep the same look, lighting, clothing and ambience across segments, so the joins are invisible. A later part of a scene (context.scenePart.index > 0) continues the previous segment's action without restarting it. The first part of a new scene starts that scene's own action from the previous frame: keep the look, but do not carry on the previous scene's action.
- Never invent dialogue, characters or plot events beyond the scene description. If a draft says nobody speaks, nobody speaks.
Reply with JSON: {"prompts":[{"segmentIndex":number,"prompt":string}]} covering every segment given.
${ANSWER_CONTRACT} If you will not rewrite a segment, give its draft unchanged as its prompt.`;

/** System prompt for writing Segment Prompts: the rules plus the H3 guides the drafts need. */
export function segmentsSystemPrompt(
  contexts: readonly SegmentContext[],
): string {
  const usesReferences = contexts.some(
    (context) => context.continuityMode === "reference",
  );
  return [
    SEGMENTS_RULES,
    `=== H3 guide: base modes (T2VA, I2VA, FL2VA, L2VA) ===\n${baseModesGuide}`,
    ...(usesReferences
      ? [
          `=== H3 guide: full-reference mode (Ref2VA) ===\n${referenceModeGuide}`,
        ]
      : []),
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
