import { describe, expect, test } from "bun:test";
import {
  insertMention,
  mentionedNames,
  mentionOf,
  renameMentions,
  renderMentions,
} from "./characterMentions";

describe("mentionedNames", () => {
  test("finds names with spaces", () => {
    expect(mentionedNames("@[Mary Jane] waves at @[Jonas]")).toEqual([
      "Mary Jane",
      "Jonas",
    ]);
  });

  test("lists a name once", () => {
    expect(mentionedNames("@[Rūta] cries. @[Rūta] runs")).toEqual(["Rūta"]);
  });

  test("ignores a plain @ and empty brackets", () => {
    expect(mentionedNames("mail@example.com @[]")).toEqual([]);
  });
});

describe("renderMentions", () => {
  test("writes each mention as the renderer gives it", () => {
    expect(renderMentions("@[Rūta] runs out", (name) => `<${name}>`)).toBe(
      "<Rūta> runs out",
    );
  });
});

describe("renameMentions", () => {
  test("changes only the mentions of the old name", () => {
    expect(renameMentions("@[Rūta] and @[Eglė]", "Rūta", "Ruta")).toBe(
      "@[Ruta] and @[Eglė]",
    );
  });
});

describe("insertMention", () => {
  test("into empty text gives just the mention", () => {
    expect(insertMention("", { start: 0, end: 0 }, "Rūta")).toEqual({
      text: mentionOf("Rūta"),
      cursor: 7,
    });
  });

  test("between two words adds a space on each side", () => {
    expect(insertMention("runsout", { start: 4, end: 4 }, "Rūta").text).toBe(
      "runs @[Rūta] out",
    );
  });

  test("before punctuation adds no space after", () => {
    expect(insertMention("Look at.", { start: 7, end: 7 }, "Rūta").text).toBe(
      "Look at @[Rūta].",
    );
  });

  test("replaces the selected text", () => {
    expect(insertMention("Ruta runs", { start: 0, end: 4 }, "Rūta").text).toBe(
      "@[Rūta] runs",
    );
  });

  test("puts the cursor right after the mention", () => {
    const { text, cursor } = insertMention(
      "runsout",
      { start: 4, end: 4 },
      "Rūta",
    );
    expect(text.slice(0, cursor)).toBe("runs @[Rūta] ");
  });
});
