import { describe, expect, test } from "bun:test";
import { changedSentences } from "./textDiff";

function marked(before: string, after: string): string[] {
  return changedSentences(before, after)
    .filter((part) => part.changed)
    .map((part) => part.text.trim());
}

describe("changedSentences", () => {
  test("marks nothing when the texts are the same", () => {
    expect(
      marked("She walks. The door opens.", "She walks. The door opens."),
    ).toEqual([]);
  });

  test("marks only the sentence with a changed word", () => {
    expect(
      marked("She walks. The door opens.", "She runs. The door opens."),
    ).toEqual(["She runs."]);
  });

  test("marks an added sentence", () => {
    expect(marked("She walks.", "She walks. A dog barks.")).toEqual([
      "A dog barks.",
    ]);
  });

  test("compares lines without a full stop", () => {
    expect(marked("summary:\nold", "summary:\nnew")).toEqual(["new"]);
  });

  test("ignores a change of spacing", () => {
    expect(marked("She  walks.", "She walks.")).toEqual([]);
  });

  test("does not split a decimal number", () => {
    expect(marked("At 1.00 seconds.", "At 1.50 seconds.")).toEqual([
      "At 1.50 seconds.",
    ]);
  });

  test("joins the parts back to the same text", () => {
    const after = "summary:\nShe walks. A dog barks!\n\nN/A";
    const joined = changedSentences("She walks.", after)
      .map((part) => part.text)
      .join("");
    expect(joined).toBe(after);
  });

  test("returns no parts for an empty text", () => {
    expect(changedSentences("a", "")).toEqual([]);
  });
});
