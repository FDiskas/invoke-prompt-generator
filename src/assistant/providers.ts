import { z } from "zod";
import { type ModelInfo, openAiBaseModel } from "./modelSuitability";

/** "nsfw": the user turned on NSFW content in Settings, so the provider must not filter adult text. */
export type ContentMode = "safe" | "nsfw";

export interface CompletionRequest {
  system: string;
  user: string;
  expectJson: boolean;
  contentMode: ContentMode;
}

export interface LanguageModelClient {
  /** Text models only: media and non-chat models are left out. */
  listModels(): Promise<ModelInfo[]>;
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

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const MAX_ERROR_LENGTH = 300;

/** Gemini answers a bad key with 400 and this text, not with 401. */
const KEY_REJECTED_TEXT = /api key/i;

/** OpenAI and Gemini both wrap a failure as { error: { message } }. */
const apiErrorSchema = z.object({ error: z.object({ message: z.string() }) });

export class ProviderApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ProviderApiError";
  }

  rejectsKey(): boolean {
    return (
      this.status === HTTP_UNAUTHORIZED ||
      this.status === HTTP_FORBIDDEN ||
      KEY_REJECTED_TEXT.test(this.message)
    );
  }
}

function errorMessageOf(body: string): string {
  try {
    const parsed = apiErrorSchema.safeParse(JSON.parse(body));
    if (parsed.success) return parsed.data.error.message;
  } catch {
    // Not JSON: show the start of the raw body.
  }
  return body.slice(0, MAX_ERROR_LENGTH);
}

async function fetchJson(url: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const message = errorMessageOf(await response.text());
    throw new ProviderApiError(
      response.status,
      `${response.status}: ${message}`,
    );
  }
  return response.json();
}

const OPENAI_BASE = "https://api.openai.com/v1";
const OPENAI_CHAT_MODEL = /^(gpt-|o\d|chatgpt-)/;

export function isOpenAiTextModel(model: string): boolean {
  const baseModel = openAiBaseModel(model);
  return (
    OPENAI_CHAT_MODEL.test(baseModel) &&
    !MEDIA_OR_NON_CHAT_MODEL.test(baseModel)
  );
}

const openAiModelsSchema = z.object({
  data: z.array(
    z.object({ id: z.string(), shutdown_date: z.string().nullish() }),
  ),
});
const openAiChatSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullable() }) }))
    .min(1),
});

export class OpenAiClient implements LanguageModelClient {
  constructor(private readonly apiKey: string) {}

  async listModels(): Promise<ModelInfo[]> {
    const json = await fetchJson(`${OPENAI_BASE}/models`, {
      headers: this.headers(),
    });
    return openAiModelsSchema
      .parse(json)
      .data.filter((model) => isOpenAiTextModel(model.id))
      .map((model) => ({
        id: model.id,
        ...(model.shutdown_date ? { shutdownDate: model.shutdown_date } : {}),
      }));
  }

  /** Chat Completions without `tools` or `audio` can only answer with text. */
  async complete(model: string, request: CompletionRequest): Promise<string> {
    refuseMediaModel(openAiBaseModel(model));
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
      inputTokenLimit: z.number().optional(),
      outputTokenLimit: z.number().optional(),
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

/** The Gemini filters a request may turn off; other harms stay blocked by Gemini itself. */
const GEMINI_ADJUSTABLE_HARMS = [
  "HARM_CATEGORY_HARASSMENT",
  "HARM_CATEGORY_HATE_SPEECH",
  "HARM_CATEGORY_SEXUALLY_EXPLICIT",
  "HARM_CATEGORY_DANGEROUS_CONTENT",
] as const;

function geminiSafetySettings(contentMode: ContentMode) {
  return contentMode === "nsfw"
    ? {
        safetySettings: GEMINI_ADJUSTABLE_HARMS.map((category) => ({
          category,
          threshold: "BLOCK_NONE",
        })),
      }
    : {};
}

export class GeminiClient implements LanguageModelClient {
  constructor(private readonly apiKey: string) {}

  async listModels(): Promise<ModelInfo[]> {
    const json = await fetchJson(
      `${GEMINI_BASE}/models?pageSize=${GEMINI_PAGE_SIZE}`,
      { headers: this.headers() },
    );
    return geminiModelsSchema
      .parse(json)
      .models.filter((model) =>
        model.supportedGenerationMethods.includes("generateContent"),
      )
      .map(({ name, inputTokenLimit, outputTokenLimit }) => ({
        id: name.replace(/^models\//, ""),
        inputTokenLimit,
        outputTokenLimit,
      }))
      .filter((model) => isGeminiTextModel(model.id));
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
          ...geminiSafetySettings(request.contentMode),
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
