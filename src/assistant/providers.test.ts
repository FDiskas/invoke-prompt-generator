import { afterEach, describe, expect, mock, test } from "bun:test";
import {
  type CompletionRequest,
  GeminiClient,
  isGeminiTextModel,
  isOpenAiTextModel,
  OpenAiClient,
  type ProviderApiError,
} from "./providers";

const realFetch = globalThis.fetch;
const REQUEST: CompletionRequest = {
  system: "s",
  user: "u",
  expectJson: false,
  contentMode: "safe",
};

function answerWith(body: unknown) {
  const fetchMock = mock(async (_url: string, _init?: RequestInit) =>
    Response.json(body),
  );
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

function failWith(status: number, body: string) {
  globalThis.fetch = mock(
    async () => new Response(body, { status }),
  ) as unknown as typeof fetch;
}

async function listError(client: OpenAiClient | GeminiClient) {
  return client.listModels().then(
    () => undefined,
    (error: unknown) => error,
  );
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
  test.each([
    "gpt-5",
    "gpt-4.1-mini",
    "o3",
    "chatgpt-4o-latest",
    "ft:gpt-4.1-mini-2025-04-14:acme::abc123",
  ])("accepts %s", (model) => {
    expect(isOpenAiTextModel(model)).toBe(true);
  });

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
    const models = await new GeminiClient("k").listModels();
    expect(models.map((model) => model.id)).toEqual(["gemini-2.5-pro"]);
  });

  test("keeps the token limits of each model", async () => {
    answerWith({
      models: [
        {
          name: "models/gemini-2.5-pro",
          supportedGenerationMethods: ["generateContent"],
          inputTokenLimit: 1_048_576,
          outputTokenLimit: 65_536,
        },
      ],
    });
    expect(await new GeminiClient("k").listModels()).toEqual([
      {
        id: "gemini-2.5-pro",
        inputTokenLimit: 1_048_576,
        outputTokenLimit: 65_536,
      },
    ]);
  });

  test("asks for text output only", async () => {
    const fetchMock = answerWith(GEMINI_TEXT_ANSWER);
    await new GeminiClient("k").complete("gemini-2.5-pro", REQUEST);
    expect(sentBody(fetchMock)).toMatchObject({
      generationConfig: { responseModalities: ["TEXT"] },
    });
  });

  test("keeps Gemini safety filters when NSFW is off", async () => {
    const fetchMock = answerWith(GEMINI_TEXT_ANSWER);
    await new GeminiClient("k").complete("gemini-2.5-pro", REQUEST);
    expect(sentBody(fetchMock)).not.toHaveProperty("safetySettings");
  });

  test("turns off the sexual content filter when NSFW is on", async () => {
    const fetchMock = answerWith(GEMINI_TEXT_ANSWER);
    await new GeminiClient("k").complete("gemini-2.5-pro", {
      ...REQUEST,
      contentMode: "nsfw",
    });
    expect(sentBody(fetchMock)).toMatchObject({
      safetySettings: expect.arrayContaining([
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
      ]),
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
    expect(await new OpenAiClient("k").listModels()).toEqual([{ id: "gpt-5" }]);
  });

  test("keeps an announced shutdown date", async () => {
    answerWith({
      data: [{ id: "gpt-4.1", shutdown_date: "2026-10-23" }],
    });
    expect(await new OpenAiClient("k").listModels()).toEqual([
      { id: "gpt-4.1", shutdownDate: "2026-10-23" },
    ]);
  });

  test("leaves out a shutdown date of null", async () => {
    answerWith({ data: [{ id: "gpt-5", shutdown_date: null }] });
    expect(await new OpenAiClient("k").listModels()).toEqual([{ id: "gpt-5" }]);
  });

  test("sends no tools, so the model cannot call image generation", async () => {
    const fetchMock = answerWith({
      choices: [{ message: { content: "hello" } }],
    });
    await new OpenAiClient("k").complete("gpt-5", REQUEST);
    expect(sentBody(fetchMock)).not.toHaveProperty("tools");
  });

  test("accepts a fine-tuned model whose organization name has a media word", async () => {
    answerWith({ choices: [{ message: { content: "hello" } }] });
    expect(
      await new OpenAiClient("k").complete(
        "ft:gpt-4.1-2025-04-14:image-team::abc",
        REQUEST,
      ),
    ).toBe("hello");
  });

  test("refuses an image model", async () => {
    answerWith({ choices: [{ message: { content: "hello" } }] });
    await expect(
      new OpenAiClient("k").complete("gpt-image-1", REQUEST),
    ).rejects.toThrow("is not a text model");
  });
});

describe("ProviderApiError", () => {
  const OPENAI_BAD_KEY = JSON.stringify({
    error: {
      message: "Incorrect API key provided: 3e7f****.",
      type: "invalid_request_error",
    },
  });
  const GEMINI_BAD_KEY = JSON.stringify({
    error: {
      code: 400,
      message: "API key not valid. Please pass a valid API key.",
      status: "INVALID_ARGUMENT",
    },
  });

  test("keeps only the message of a JSON error", async () => {
    failWith(401, OPENAI_BAD_KEY);
    const error = await listError(new OpenAiClient("k"));
    expect((error as Error).message).toBe(
      "401: Incorrect API key provided: 3e7f****.",
    );
  });

  test("keeps the start of a body that is not JSON", async () => {
    failWith(502, "Bad gateway");
    const error = await listError(new OpenAiClient("k"));
    expect((error as Error).message).toBe("502: Bad gateway");
  });

  test("says that a 401 rejects the key", async () => {
    failWith(401, OPENAI_BAD_KEY);
    const error = await listError(new OpenAiClient("k"));
    expect((error as ProviderApiError).rejectsKey()).toBe(true);
  });

  test("says that a Gemini 400 about the API key rejects the key", async () => {
    failWith(400, GEMINI_BAD_KEY);
    const error = await listError(new GeminiClient("k"));
    expect((error as ProviderApiError).rejectsKey()).toBe(true);
  });

  test("does not blame the key for a server error", async () => {
    failWith(500, JSON.stringify({ error: { message: "Server error" } }));
    const error = await listError(new OpenAiClient("k"));
    expect((error as ProviderApiError).rejectsKey()).toBe(false);
  });
});
