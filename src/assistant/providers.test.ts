import { afterEach, describe, expect, mock, test } from "bun:test";
import {
  GeminiClient,
  isGeminiTextModel,
  isOpenAiTextModel,
  OpenAiClient,
} from "./providers";

const realFetch = globalThis.fetch;
const REQUEST = { system: "s", user: "u", expectJson: false };

function answerWith(body: unknown) {
  const fetchMock = mock(
    async (_url: string, _init?: RequestInit) => Response.json(body),
  );
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

function sentBody(fetchMock: ReturnType<typeof answerWith>): unknown {
  const init = fetchMock.mock.calls[0]?.[1];
  return JSON.parse(String(init?.body));
}

const GEMINI_TEXT_ANSWER = {
  candidates: [{ content: { parts: [{ text: "hello" }] } }],
};

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("isOpenAiTextModel", () => {
  test.each(["gpt-5", "gpt-4.1-mini", "o3", "chatgpt-4o-latest"])(
    "accepts %s",
    (model) => {
      expect(isOpenAiTextModel(model)).toBe(true);
    },
  );

  test.each([
    "gpt-image-1",
    "dall-e-3",
    "sora-2",
    "gpt-4o-audio-preview",
    "gpt-realtime",
    "gpt-4o-mini-tts",
    "text-embedding-3-small",
  ])("rejects %s", (model) => {
    expect(isOpenAiTextModel(model)).toBe(false);
  });
});

describe("isGeminiTextModel", () => {
  test.each(["gemini-2.5-pro", "gemini-3-flash", "gemma-3-27b-it"])(
    "accepts %s",
    (model) => {
      expect(isGeminiTextModel(model)).toBe(true);
    },
  );

  test.each([
    "gemini-2.5-flash-image",
    "gemini-2.0-flash-preview-image-generation",
    "nano-banana-pro-preview",
    "imagen-4.0-generate-001",
    "veo-3.0-generate-001",
    "gemini-2.5-flash-preview-tts",
    "gemini-2.5-flash-native-audio-latest",
    "gemini-live-2.5-flash",
  ])("rejects %s", (model) => {
    expect(isGeminiTextModel(model)).toBe(false);
  });
});

describe("GeminiClient", () => {
  test("lists only text models", async () => {
    answerWith({
      models: [
        {
          name: "models/gemini-2.5-pro",
          supportedGenerationMethods: ["generateContent"],
        },
        {
          name: "models/gemini-2.5-flash-image",
          supportedGenerationMethods: ["generateContent"],
        },
      ],
    });
    expect(await new GeminiClient("k").listModels()).toEqual([
      "gemini-2.5-pro",
    ]);
  });

  test("asks for text output only", async () => {
    const fetchMock = answerWith(GEMINI_TEXT_ANSWER);
    await new GeminiClient("k").complete("gemini-2.5-pro", REQUEST);
    expect(sentBody(fetchMock)).toMatchObject({
      generationConfig: { responseModalities: ["TEXT"] },
    });
  });

  test("keeps only the text parts of an answer", async () => {
    answerWith({
      candidates: [
        {
          content: {
            parts: [
              { text: "hello" },
              { inlineData: { mimeType: "image/png", data: "AAAA" } },
            ],
          },
        },
      ],
    });
    expect(
      await new GeminiClient("k").complete("gemini-2.5-pro", REQUEST),
    ).toBe("hello");
  });

  test("refuses an image model without calling the API", async () => {
    const fetchMock = answerWith(GEMINI_TEXT_ANSWER);
    await new GeminiClient("k")
      .complete("gemini-2.5-flash-image", REQUEST)
      .catch(() => undefined);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("OpenAiClient", () => {
  test("lists only text models", async () => {
    answerWith({
      data: [{ id: "gpt-5" }, { id: "gpt-image-1" }, { id: "sora-2" }],
    });
    expect(await new OpenAiClient("k").listModels()).toEqual(["gpt-5"]);
  });

  test("sends no tools, so the model cannot call image generation", async () => {
    const fetchMock = answerWith({
      choices: [{ message: { content: "hello" } }],
    });
    await new OpenAiClient("k").complete("gpt-5", REQUEST);
    expect(sentBody(fetchMock)).not.toHaveProperty("tools");
  });

  test("refuses an image model", async () => {
    answerWith({ choices: [{ message: { content: "hello" } }] });
    await expect(
      new OpenAiClient("k").complete("gpt-image-1", REQUEST),
    ).rejects.toThrow("is not a text model");
  });
});
