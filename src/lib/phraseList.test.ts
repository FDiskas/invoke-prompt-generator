import { describe, expect, test } from "bun:test";
import { hasPhrase, togglePhrase } from "./phraseList";

describe("togglePhrase", () => {
  test("starts an empty text with the phrase, capitalized", () => {
    expect(togglePhrase("", "solo piano")).toBe("Solo piano");
  });

  test("adds the phrase after a comma", () => {
    expect(togglePhrase("Solo piano", "slow tempo")).toBe(
      "Solo piano, slow tempo",
    );
  });

  test("drops a final full stop before it adds the phrase", () => {
    expect(togglePhrase("Sparse piano notes.", "cello")).toBe(
      "Sparse piano notes, cello",
    );
  });

  test("takes out a phrase that is already there", () => {
    expect(togglePhrase("Solo piano, slow tempo", "solo piano")).toBe(
      "Slow tempo",
    );
  });

  test("taking out the only phrase gives an empty text", () => {
    expect(togglePhrase("Footsteps", "footsteps")).toBe("");
  });
});

describe("hasPhrase", () => {
  test("finds a phrase whatever its case", () => {
    expect(hasPhrase("Rain, Distant traffic", "distant traffic")).toBe(true);
  });

  test("does not match a phrase inside a longer part", () => {
    expect(hasPhrase("Wet footsteps on stone", "footsteps")).toBe(false);
  });
});
