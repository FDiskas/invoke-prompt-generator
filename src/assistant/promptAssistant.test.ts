import { describe, expect, test } from "bun:test";
import { resolveSegments } from "@/domain/segmentPrompts";
import { filmWithScenes } from "@/domain/testFilm";
import { DEFAULT_SETTINGS } from "@/storage/database";
import {
  contentModeOf,
  createPromptAssistant,
  type DescriptionKind,
  filmDraftSystemPrompt,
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
    listModels: async () => [{ id: "model-a" }],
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
  test("asks for the draft instead of a refusal", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).toContain(
      "If you will not rewrite a segment, give its draft unchanged as its prompt.",
    );
  });

  test("carries the H3 base guide", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).toContain(
      "integrated_multimodal_description",
    );
  });

  test("keeps each Segment to its own share of the Scene description", () => {
    const prompt = segmentsSystemPrompt(contexts, "safe");
    expect(prompt).toContain(
      "never pull in sentences from other parts of the scene",
    );
    expect(prompt).toContain("context.sceneStartSec to context.sceneEndSec");
  });

  test("extends the draft instead of replacing it", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).toContain(
      "Never write a new text in its place.",
    );
  });

  test("keeps the Scene description sentences word for word", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).toContain(
      "Never paraphrase, summarize, shorten, merge or replace these sentences",
    );
  });

  test("puts the task after the H3 guides", () => {
    const prompt = segmentsSystemPrompt(contexts, "safe");
    expect(prompt.indexOf("=== Your task ===")).toBeGreaterThan(
      prompt.indexOf("=== H3 guide: base modes"),
    );
  });

  test("forbids new shots and cuts", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).toContain(
      "No new [Shot N] and no new cut",
    );
  });

  test("asks for music by instruments and tempo, not mood", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).toContain(
      "non_diegetic_music: describe the instruments, tempo, rhythm and changes in volume, never a mood or a feeling.",
    );
  });

  test("keeps screen text untranslated in quotation marks", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).toContain(
      "in double quotation marks, word for word and untranslated",
    );
  });

  test("leaves out the Ref2VA guide in frame-chain mode", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).not.toContain("retention_analysis");
  });

  test("adds the Ref2VA guide in reference mode", () => {
    const referenceContexts = contexts.map((context) => ({
      ...context,
      continuityMode: "reference" as const,
    }));
    expect(segmentsSystemPrompt(referenceContexts, "safe")).toContain(
      "retention_analysis",
    );
  });
});

describe("NSFW content", () => {
  test("off asks for mature scenes in a non-graphic way", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).toContain(
      "in a non-graphic, cinematic way",
    );
  });

  test("on keeps the user's explicit words", () => {
    expect(segmentsSystemPrompt(contexts, "nsfw")).toContain(
      "never soften, censor, replace with a euphemism, imply or leave out any of it",
    );
  });

  test("on drops the non-graphic rule", () => {
    expect(segmentsSystemPrompt(contexts, "nsfw")).not.toContain(
      "non-graphic",
    );
  });

  test("on forbids sentences that soften the act", () => {
    expect(segmentsSystemPrompt(contexts, "nsfw")).toContain(
      'no "non-explicit" framing',
    );
  });

  test("on repeats the rule after the guides", () => {
    const prompt = segmentsSystemPrompt(contexts, "nsfw");
    expect(prompt.lastIndexOf("Adult content (NSFW is on)")).toBeGreaterThan(
      prompt.indexOf("=== Your task ==="),
    );
  });

  test("off adds no adult content rule to the task", () => {
    expect(segmentsSystemPrompt(contexts, "safe")).not.toContain(
      "Adult content (NSFW is on)",
    );
  });

  test("on keeps every character an adult", () => {
    expect(segmentsSystemPrompt(contexts, "nsfw")).toContain(
      "Every character is an adult.",
    );
  });

  test("on also applies to description expansion", async () => {
    const client = fakeClient("A description");
    await new PromptAssistant(client, "m", "nsfw").expandDescription(
      "scene",
      "text",
    );
    expect(client.requests[0]?.system).toContain("Every character is an adult.");
  });

  test("goes to the provider with each request", async () => {
    const client = fakeClient('{"prompts":[]}');
    await new PromptAssistant(client, "m", "nsfw").writeSegmentPrompts(
      "Film",
      contexts,
    );
    expect(client.requests[0]?.contentMode).toBe("nsfw");
  });

  test("is off by default", () => {
    expect(contentModeOf(DEFAULT_SETTINGS)).toBe("safe");
  });

  test("follows the Settings switch", () => {
    expect(contentModeOf({ ...DEFAULT_SETTINGS, nsfw: true })).toBe("nsfw");
  });
});

async function expandSystemFor(kind: DescriptionKind): Promise<string> {
  const client = fakeClient("A description");
  await new PromptAssistant(client, "m", "safe").expandDescription(kind, "text");
  return client.requests[0]?.system ?? "";
}

describe("expandDescription", () => {
  test("describes music by instruments and tempo, not mood", async () => {
    expect(await expandSystemFor("music")).toContain(
      "Never say what mood it has or what feeling it creates.",
    );
  });

  test("describes a voice by how it sounds", async () => {
    expect(await expandSystemFor("voice")).toContain(
      "age, gender, pitch, timbre, speaking rate and accent",
    );
  });

  test("gives each kind only its own rules", async () => {
    expect(await expandSystemFor("sound")).not.toContain("timbre");
  });

  test("forbids vague quality words", async () => {
    expect(await expandSystemFor("scene")).toContain("high quality, 4k");
  });

  test("answers with the trimmed description", async () => {
    const answer = await new PromptAssistant(
      fakeClient("  Rain on glass.  "),
      "m", "safe",
    ).expandDescription("sound", "rain");
    expect(answer).toBe("Rain on glass.");
  });
});

const PROMPT_A =
  "integrated_multimodal_description: A\noverall_soundscape: rain\nnon_diegetic_music: N/A";
const PROMPT_B =
  "integrated_multimodal_description: B\noverall_soundscape: wind\nnon_diegetic_music: N/A";
const REFUSAL = "I can’t create a photorealistic video prompt for this scene.";

function writeFrom(prompts: { segmentIndex: number; prompt: string }[]) {
  return new PromptAssistant(
    fakeClient(JSON.stringify({ prompts })),
    "m", "safe",
  ).writeSegmentPrompts("Film", contexts);
}

describe("PromptAssistant", () => {
  test("sends each Segment with its H3 draft", async () => {
    const client = fakeClient('{"prompts":[]}');
    await new PromptAssistant(client, "m", "safe").writeSegmentPrompts(
      "Film",
      contexts,
    );
    const sent = JSON.parse(client.requests[0]?.user ?? "{}");
    expect(sent.segments[0].draft).toStartWith(
      "integrated_multimodal_description:",
    );
  });

  test("reads one prompt per Segment from JSON", async () => {
    const { written } = await writeFrom([
      { segmentIndex: 0, prompt: PROMPT_A },
      { segmentIndex: 1, prompt: PROMPT_B },
    ]);
    expect(written.map((item) => item.prompt)).toEqual([PROMPT_A, PROMPT_B]);
  });

  test("accepts JSON wrapped in a code fence", async () => {
    const answer = `\`\`\`json\n${JSON.stringify({
      prompts: [{ segmentIndex: 0, prompt: PROMPT_A }],
    })}\n\`\`\``;
    const { written } = await new PromptAssistant(
      fakeClient(answer),
      "m", "safe",
    ).writeSegmentPrompts("Film", contexts);
    expect(written).toHaveLength(1);
  });

  test("ignores prompts for Segments it was not asked about", async () => {
    const { written } = await writeFrom([
      { segmentIndex: 9, prompt: PROMPT_A },
    ]);
    expect(written).toEqual([]);
  });

  test("does not keep a refusal as a Segment Prompt", async () => {
    const { written } = await writeFrom([
      { segmentIndex: 0, prompt: REFUSAL },
      { segmentIndex: 1, prompt: PROMPT_B },
    ]);
    expect(written.map((item) => item.segmentIndex)).toEqual([1]);
  });

  test("reports what the AI answered instead of a prompt", async () => {
    const { declined } = await writeFrom([
      { segmentIndex: 0, prompt: REFUSAL },
      { segmentIndex: 1, prompt: PROMPT_B },
    ]);
    expect(declined).toEqual([{ segmentIndex: 0, answer: REFUSAL }]);
  });

  test("reports a Segment the AI left out", async () => {
    const { declined } = await writeFrom([
      { segmentIndex: 1, prompt: PROMPT_B },
    ]);
    expect(declined).toEqual([{ segmentIndex: 0, answer: "" }]);
  });

  test("reports nothing when every Segment is written", async () => {
    const { declined } = await writeFrom([
      { segmentIndex: 0, prompt: PROMPT_A },
      { segmentIndex: 1, prompt: PROMPT_B },
    ]);
    expect(declined).toEqual([]);
  });

  test("rejects an answer that is not the expected JSON", async () => {
    const assistant = new PromptAssistant(fakeClient("no json"), "m", "safe");
    await expect(
      assistant.writeSegmentPrompts("Film", contexts),
    ).rejects.toThrow();
  });

  test("asks for JSON when writing Segment Prompts", async () => {
    const client = fakeClient(JSON.stringify({ prompts: [] }));
    await new PromptAssistant(client, "m", "safe").writeSegmentPrompts(
      "Film",
      contexts,
    );
    expect(client.requests[0]?.expectJson).toBe(true);
  });

  test("default settings choose Gemini but need a key first", () => {
    expect(DEFAULT_SETTINGS.assistantProvider).toBe("gemini");
    expect(createPromptAssistant(DEFAULT_SETTINGS)).toBeUndefined();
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

describe("draftFilm", () => {
  const film = filmWithScenes([]);
  const answer = JSON.stringify({
    scenes: [{ title: "Street", description: "", durationSec: 8 }],
  });

  test("reads the drafted Scenes", async () => {
    const assistant = new PromptAssistant(
      fakeClient(answer),
      "model-a",
      "safe",
    );
    const draft = await assistant.draftFilm({ idea: "A walk", film });
    expect(draft.scenes.map((scene) => scene.title)).toEqual(["Street"]);
  });

  test("sends the wanted length", async () => {
    const client = fakeClient(answer);
    await new PromptAssistant(client, "model-a", "safe").draftFilm({
      idea: "A walk",
      lengthSec: 12,
      film,
    });
    expect(JSON.parse(client.requests[0]?.user ?? "{}").lengthSec).toBe(12);
  });

  test("fails on an answer without Scenes", async () => {
    const assistant = new PromptAssistant(
      fakeClient(JSON.stringify({ scenes: [] })),
      "model-a",
      "safe",
    );
    await expect(
      assistant.draftFilm({ idea: "A walk", film }),
    ).rejects.toThrow();
  });
});

describe("filmDraftSystemPrompt", () => {
  test("lists the camera movements H3 knows", () => {
    expect(filmDraftSystemPrompt("safe")).toContain("push in, pull out");
  });

  test("keeps the user's Characters", () => {
    expect(filmDraftSystemPrompt("safe")).toContain(
      "existingCharacters are the user's own",
    );
  });

  test("carries the NSFW rule when it is on", () => {
    expect(filmDraftSystemPrompt("nsfw")).toContain("never soften, censor");
  });
});
