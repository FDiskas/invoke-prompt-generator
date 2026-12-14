import { z } from "zod";
import type { SegmentContext } from "@/domain/segmentContext";
import type { AppSettings } from "@/storage/database";
import {
  GeminiClient,
  type LanguageModelClient,
  OpenAiClient,
} from "./providers";

export type DescriptionKind =
  "character appearance" | "scene" | "sound" | "voice";

const EXPAND_SYSTEM = `You help write prompts for MiniMax H3, a model that generates video with sound.
Rewrite the user's text as a vivid, concrete English description for a video model.
Translate it to English if needed. Keep every fact the user gave. Do not add story events or new characters.
Answer with the description only, at most 80 words, no quotes, no lists.`;

const SEGMENTS_SYSTEM = `You write prompts for MiniMax H3, a model that generates one video clip with synchronized sound per prompt.
The clips are joined into one continuous film. You get a JSON list of segments with their timeline content.
For each segment, write one English prompt of 60-160 words that:
- describes the setting, the characters' appearance, the camera shot and movement, and actions in time order;
- keeps the same look, lighting, clothing and ambient sound across segments, so the joins are invisible;
- for "previousSegment" starts, continues the previous segment's action without restarting it;
- quotes every dialogue line verbatim in its original language, says who speaks to whom, the language and the tone, and keeps the given time order;
- names the ambient sounds of the segment;
- never invents dialogue; if a segment has no dialogue, nobody speaks.
Reply with JSON: {"prompts":[{"segmentIndex":number,"prompt":string}]} covering every segment given.`;

const segmentPromptsSchema = z.object({
  prompts: z.array(
    z.object({ segmentIndex: z.number().int(), prompt: z.string().min(1) }),
  ),
});

export interface WrittenSegmentPrompt {
  segmentIndex: number;
  prompt: string;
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
  ): Promise<WrittenSegmentPrompt[]> {
    const answer = await this.client.complete(this.model, {
      system: SEGMENTS_SYSTEM,
      user: JSON.stringify({ film: filmTitle, segments: contexts }),
      expectJson: true,
    });
    const wanted = new Set(contexts.map((context) => context.segmentIndex));
    return segmentPromptsSchema
      .parse(JSON.parse(stripCodeFence(answer)))
      .prompts.filter((written) => wanted.has(written.segmentIndex));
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
