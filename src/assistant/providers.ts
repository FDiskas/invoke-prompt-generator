import { z } from "zod";

export interface CompletionRequest {
  system: string;
  user: string;
  expectJson: boolean;
}

export interface LanguageModelClient {
  listModels(): Promise<string[]>;
  complete(model: string, request: CompletionRequest): Promise<string>;
}

/** Model names that make images, video or sound, or that do not chat: never used to write text. */
const MEDIA_OR_NON_CHAT_MODEL =
  /(image|imagen|dall-e|banana|sora|veo|video|audio|realtime|tts|transcribe|live|embedding|search|moderation)/;

function refuseMediaModel(model: string): void {
  if (MEDIA_OR_NON_CHAT_MODEL.test(model)) {
    throw new Error(
      `${model} is not a text model. Choose a text model in Settings.`,
    );
  }
}

async function fetchJson(url: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `${response.status} ${response.statusText}: ${body.slice(0, 300)}`,
    );
  }
  return response.json();
}

const OPENAI_BASE = "https://api.openai.com/v1";
const OPENAI_CHAT_MODEL = /^(gpt-|o\d|chatgpt-)/;

export function isOpenAiTextModel(model: string): boolean {
  return OPENAI_CHAT_MODEL.test(model) && !MEDIA_OR_NON_CHAT_MODEL.test(model);
}

const openAiModelsSchema = z.object({
  data: z.array(z.object({ id: z.string() })),
});
const openAiChatSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullable() }) }))
    .min(1),
});

export class OpenAiClient implements LanguageModelClient {
  constructor(private readonly apiKey: string) {}

  async listModels(): Promise<string[]> {
    const json = await fetchJson(`${OPENAI_BASE}/models`, {
      headers: this.headers(),
    });
    return openAiModelsSchema
      .parse(json)
      .data.map((model) => model.id)
      .filter(isOpenAiTextModel)
      .sort();
  }

  /** Chat Completions without `tools` or `audio` can only answer with text. */
  async complete(model: string, request: CompletionRequest): Promise<string> {
    refuseMediaModel(model);
    const json = await fetchJson(`${OPENAI_BASE}/chat/completions`, {
      method: "POST",
      headers: { ...this.headers(), "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: request.system },
          { role: "user", content: request.user },
        ],
        ...(request.expectJson
          ? { response_format: { type: "json_object" } }
          : {}),
      }),
    });
    return openAiChatSchema.parse(json).choices[0]?.message.content ?? "";
  }

  private headers(): Record<string, string> {
    return { Authorization: `Bearer ${this.apiKey}` };
  }
}

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const GEMINI_PAGE_SIZE = 1000;

export function isGeminiTextModel(model: string): boolean {
  return !MEDIA_OR_NON_CHAT_MODEL.test(model);
}

const geminiModelsSchema = z.object({
  models: z.array(
    z.object({
      name: z.string(),
      supportedGenerationMethods: z.array(z.string()).default([]),
    }),
  ),
});
const geminiContentSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })),
        }),
      }),
    )
    .min(1),
});

export class GeminiClient implements LanguageModelClient {
  constructor(private readonly apiKey: string) {}

  async listModels(): Promise<string[]> {
    const json = await fetchJson(
      `${GEMINI_BASE}/models?pageSize=${GEMINI_PAGE_SIZE}`,
      { headers: this.headers() },
    );
    return geminiModelsSchema
      .parse(json)
      .models.filter((model) =>
        model.supportedGenerationMethods.includes("generateContent"),
      )
      .map((model) => model.name.replace(/^models\//, ""))
      .filter(isGeminiTextModel)
      .sort();
  }

  async complete(model: string, request: CompletionRequest): Promise<string> {
    refuseMediaModel(model);
    const json = await fetchJson(
      `${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { ...this.headers(), "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.system }] },
          contents: [{ role: "user", parts: [{ text: request.user }] }],
          generationConfig: {
            responseModalities: ["TEXT"],
            ...(request.expectJson
              ? { responseMimeType: "application/json" }
              : {}),
          },
        }),
      },
    );
    const [candidate] = geminiContentSchema.parse(json).candidates;
    return (
      candidate?.content.parts.map((part) => part.text ?? "").join("") ?? ""
    );
  }

  private headers(): Record<string, string> {
    return { "x-goog-api-key": this.apiKey };
  }
}
