import { describe, expect, test } from "bun:test";
import { resolveSegments } from "@/domain/segmentPrompts";
import { filmWithScenes } from "@/domain/testFilm";
import { DEFAULT_SETTINGS } from "@/storage/database";
import {
  createPromptAssistant,
  PromptAssistant,
  segmentsSystemPrompt,
} from "./promptAssistant";
import type { CompletionRequest, LanguageModelClient } from "./providers";

function fakeClient(
  answer: string,
): LanguageModelClient & { requests: CompletionRequest[] } {
  const requests: CompletionRequest[] = [];
  return {
    requests,
    listModels: async () => ["model-a"],
    complete: async (_model, request) => {
      requests.push(request);
      return answer;
    },
  };
}

const contexts = resolveSegments(filmWithScenes([20])).map(
  (resolved) => resolved.context,
);

describe("segmentsSystemPrompt", () => {
  test("carries the H3 base guide", () => {
    expect(segmentsSystemPrompt(contexts)).toContain(
      "integrated_multimodal_description",
    );
  });

  test("makes the Scene description the backbone of its Segments", () => {
    expect(segmentsSystemPrompt(contexts)).toContain(
      "The scene description (context.sceneDescription) is the backbone of its scene.",
    );
  });

  test("leaves out the Ref2VA guide in frame-chain mode", () => {
    expect(segmentsSystemPrompt(contexts)).not.toContain("retention_analysis");
  });

  test("adds the Ref2VA guide in reference mode", () => {
    const referenceContexts = contexts.map((context) => ({
      ...context,
      continuityMode: "reference" as const,
    }));
    expect(segmentsSystemPrompt(referenceContexts)).toContain(
      "retention_analysis",
    );
  });
});

describe("PromptAssistant", () => {
  test("sends each Segment with its H3 draft", async () => {
    const client = fakeClient('{"prompts":[]}');
    await new PromptAssistant(client, "m").writeSegmentPrompts(
      "Film",
      contexts,
    );
    const sent = JSON.parse(client.requests[0]?.user ?? "{}");
    expect(sent.segments[0].draft).toStartWith(
      "integrated_multimodal_description:",
    );
  });

  test("reads one prompt per Segment from JSON", async () => {
    const answer = JSON.stringify({
      prompts: [
        { segmentIndex: 0, prompt: "A" },
        { segmentIndex: 1, prompt: "B" },
      ],
    });
    const written = await new PromptAssistant(
      fakeClient(answer),
      "m",
    ).writeSegmentPrompts("Film", contexts);
    expect(written.map((item) => item.prompt)).toEqual(["A", "B"]);
  });

  test("accepts JSON wrapped in a code fence", async () => {
    const answer =
      '```json\n{"prompts":[{"segmentIndex":0,"prompt":"A"}]}\n```';
    const written = await new PromptAssistant(
      fakeClient(answer),
      "m",
    ).writeSegmentPrompts("Film", contexts);
    expect(written).toHaveLength(1);
  });

  test("ignores prompts for Segments it was not asked about", async () => {
    const answer = JSON.stringify({
      prompts: [{ segmentIndex: 9, prompt: "X" }],
    });
    const written = await new PromptAssistant(
      fakeClient(answer),
      "m",
    ).writeSegmentPrompts("Film", contexts);
    expect(written).toEqual([]);
  });

  test("rejects an answer that is not the expected JSON", async () => {
    const assistant = new PromptAssistant(fakeClient("no json"), "m");
    await expect(
      assistant.writeSegmentPrompts("Film", contexts),
    ).rejects.toThrow();
  });

  test("asks for JSON when writing Segment Prompts", async () => {
    const client = fakeClient(JSON.stringify({ prompts: [] }));
    await new PromptAssistant(client, "m").writeSegmentPrompts(
      "Film",
      contexts,
    );
    expect(client.requests[0]?.expectJson).toBe(true);
  });

  test("no assistant exists without a key", () => {
    expect(
      createPromptAssistant({
        ...DEFAULT_SETTINGS,
        assistantProvider: "openai",
        openaiModel: "gpt",
      }),
    ).toBeUndefined();
  });

  test("no assistant exists without a model", () => {
    expect(
      createPromptAssistant({
        ...DEFAULT_SETTINGS,
        assistantProvider: "gemini",
        geminiKey: "k",
      }),
    ).toBeUndefined();
  });
});
