import { describe, expect, test } from "bun:test";
import {
  groupModels,
  type ModelProblem,
  openAiBaseModel,
  rankModels,
  rateGeminiModel,
  rateOpenAiModel,
} from "./modelSuitability";

const ENOUGH_INPUT = 1_048_576;
const ENOUGH_OUTPUT = 65_536;

describe("rateOpenAiModel", () => {
  test.each(["gpt-6.3-astra", "gpt-5.5", "gpt-4.1", "o3"])(
    "recommends %s",
    (id) => {
      expect(rateOpenAiModel({ id })).toEqual({ tier: "recommended" });
    },
  );

  test.each([
    "gpt-5-mini",
    "gpt-4.1-nano",
    "o4-mini",
    "gpt-4o",
    "chatgpt-4o-latest",
  ])("rates %s as light", (id) => {
    expect(rateOpenAiModel({ id })).toEqual({ tier: "light" });
  });

  test.each<[string, ModelProblem]>([
    ["gpt-5-pro", "responsesApiOnly"],
    ["o3-pro-2025-06-10", "responsesApiOnly"],
    ["gpt-5-codex", "responsesApiOnly"],
    ["o3-deep-research", "responsesApiOnly"],
    ["computer-use-preview", "responsesApiOnly"],
    ["gpt-3.5-turbo", "outdated"],
    ["gpt-4", "outdated"],
    ["gpt-4-0613", "outdated"],
    ["gpt-4-turbo", "outdated"],
    ["gpt-4-1106-preview", "outdated"],
    ["gpt-3.5-turbo-instruct", "outdated"],
    ["o1-mini", "outdated"],
    ["gpt-6.3-astra-healthcare", "specialPurpose"],
  ])("marks %s as unsuitable: %s", (id, problem) => {
    expect(rateOpenAiModel({ id })).toEqual({ tier: "unsuitable", problem });
  });
});

describe("rateOpenAiModel with metadata", () => {
  test("marks a model with an announced shutdown date as unsuitable", () => {
    expect(
      rateOpenAiModel({ id: "gpt-5", shutdownDate: "2026-10-23" }),
    ).toEqual({ tier: "unsuitable", problem: "shutdownAnnounced" });
  });

  test("rates a fine-tuned model as its base model", () => {
    expect(
      rateOpenAiModel({ id: "ft:gpt-4.1-mini-2025-04-14:acme::abc123" }),
    ).toEqual({ tier: "light" });
  });

  test("applies the base model rules to a fine-tuned model", () => {
    expect(rateOpenAiModel({ id: "ft:gpt-3.5-turbo-0125:acme::abc" })).toEqual({
      tier: "unsuitable",
      problem: "outdated",
    });
  });
});

describe("openAiBaseModel", () => {
  test("returns the base of a fine-tuned model", () => {
    expect(openAiBaseModel("ft:gpt-4.1-2025-04-14:acme:custom:abc")).toBe(
      "gpt-4.1-2025-04-14",
    );
  });

  test("returns a normal model name unchanged", () => {
    expect(openAiBaseModel("gpt-5")).toBe("gpt-5");
  });
});

describe("rateGeminiModel", () => {
  test("recommends a full model with enough tokens", () => {
    expect(
      rateGeminiModel({
        id: "gemini-3.8-flash",
        inputTokenLimit: ENOUGH_INPUT,
        outputTokenLimit: ENOUGH_OUTPUT,
      }),
    ).toEqual({ tier: "recommended" });
  });

  test("recommends a model without known limits by its name", () => {
    expect(rateGeminiModel({ id: "gemini-3.1-pro" })).toEqual({
      tier: "recommended",
    });
  });

  test("rates a Flash-Lite model as light", () => {
    expect(rateGeminiModel({ id: "gemini-3.5-flash-lite" })).toEqual({
      tier: "light",
    });
  });

  test.each<[string, ModelProblem]>([
    ["gemma-3-27b-it", "noSystemInstruction"],
    ["gemma-3n-e4b-it", "noSystemInstruction"],
    ["gemini-robotics-er-1.5-preview", "specialPurpose"],
    ["gemini-2.5-computer-use-preview-10-2025", "specialPurpose"],
    ["learnlm-2.0-flash-experimental", "specialPurpose"],
    ["gemini-3.8-flash-medical", "specialPurpose"],
  ])("marks %s as unsuitable: %s", (id, problem) => {
    expect(rateGeminiModel({ id })).toEqual({ tier: "unsuitable", problem });
  });

  test("marks an answer limit just below 32k as too small", () => {
    expect(
      rateGeminiModel({ id: "gemini-x", outputTokenLimit: 32_767 }),
    ).toEqual({ tier: "unsuitable", problem: "smallOutput" });
  });

  test("accepts an answer limit of exactly 32k", () => {
    expect(
      rateGeminiModel({ id: "gemini-x", outputTokenLimit: 32_768 }),
    ).toEqual({ tier: "recommended" });
  });

  test("marks a context below 64k as too small", () => {
    expect(
      rateGeminiModel({
        id: "gemini-x",
        inputTokenLimit: 32_768,
        outputTokenLimit: ENOUGH_OUTPUT,
      }),
    ).toEqual({ tier: "unsuitable", problem: "smallContext" });
  });
});

describe("rankModels", () => {
  const ids = (names: string[]) =>
    rankModels(
      names.map((id) => ({ id })),
      rateOpenAiModel,
    ).map((model) => model.id);

  test("puts recommended before light before unsuitable", () => {
    expect(ids(["gpt-3.5-turbo", "gpt-5-mini", "gpt-5"])).toEqual([
      "gpt-5",
      "gpt-5-mini",
      "gpt-3.5-turbo",
    ]);
  });

  test("puts the newest generation first", () => {
    expect(ids(["gpt-4.1", "gpt-6.3-astra", "gpt-5.5"])).toEqual([
      "gpt-6.3-astra",
      "gpt-5.5",
      "gpt-4.1",
    ]);
  });

  test("puts an alias before its dated snapshot", () => {
    expect(ids(["gpt-4.1-2025-04-14", "gpt-4.1"])).toEqual([
      "gpt-4.1",
      "gpt-4.1-2025-04-14",
    ]);
  });

  test("keeps the rating on each model", () => {
    const [ranked] = rankModels([{ id: "gpt-5" }], rateOpenAiModel);
    expect(ranked?.rating).toEqual({ tier: "recommended" });
  });

  test("returns an empty list for no models", () => {
    expect(ids([])).toEqual([]);
  });
});

describe("groupModels", () => {
  const groupsOf = (names: string[]) =>
    groupModels(
      rankModels(
        names.map((id) => ({ id })),
        rateOpenAiModel,
      ),
    ).map((group) => [group.kind, group.models.map((model) => model.id)]);

  test("orders the groups: recommended, light, older versions, not usable", () => {
    expect(
      groupsOf(["gpt-5-pro", "gpt-5.5-2026-04-23", "gpt-5-mini", "gpt-5.5"]),
    ).toEqual([
      ["recommended", ["gpt-5.5"]],
      ["light", ["gpt-5-mini"]],
      ["olderVersions", ["gpt-5.5-2026-04-23"]],
      ["unsuitable", ["gpt-5-pro"]],
    ]);
  });

  test("keeps a dated snapshot in its tier when its alias is not listed", () => {
    expect(groupsOf(["gpt-5.5-2026-04-23"])).toEqual([
      ["recommended", ["gpt-5.5-2026-04-23"]],
    ]);
  });

  test("moves a light snapshot to older versions", () => {
    expect(groupsOf(["gpt-5.4-mini", "gpt-5.4-mini-2026-03-17"])).toEqual([
      ["light", ["gpt-5.4-mini"]],
      ["olderVersions", ["gpt-5.4-mini-2026-03-17"]],
    ]);
  });

  test("keeps an unsuitable snapshot in not usable", () => {
    expect(groupsOf(["gpt-5.5-pro", "gpt-5.5-pro-2026-04-23"])).toEqual([
      ["unsuitable", ["gpt-5.5-pro", "gpt-5.5-pro-2026-04-23"]],
    ]);
  });

  test("treats a Gemini -001 copy as an older version", () => {
    const groups = groupModels(
      rankModels(
        [{ id: "gemini-3.8-flash" }, { id: "gemini-3.8-flash-001" }],
        rateGeminiModel,
      ),
    );
    expect(groups.map((group) => group.kind)).toEqual([
      "recommended",
      "olderVersions",
    ]);
  });

  test("leaves out empty groups", () => {
    expect(groupsOf([])).toEqual([]);
  });
});
