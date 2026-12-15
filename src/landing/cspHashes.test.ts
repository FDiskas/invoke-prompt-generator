import { describe, expect, test } from "bun:test";
import { hashesMissingFromPolicy, inlineScriptHashes } from "./cspHashes";

const INLINE = "<script>document.title = 'x';</script>";
const INLINE_HASH = "'sha256-50Gb08pbYvh/czsoacHlOU9i8miF5rMrUy6xPcLN6qo='";

describe("inlineScriptHashes", () => {
  test("hashes the exact text of an inline script", () => {
    expect(inlineScriptHashes(INLINE)).toEqual([INLINE_HASH]);
  });

  test("skips scripts loaded from a file", () => {
    expect(
      inlineScriptHashes('<script type="module" src="./a.js"></script>'),
    ).toEqual([]);
  });

  test("skips JSON-LD data blocks", () => {
    expect(
      inlineScriptHashes('<script type="application/ld+json">{}</script>'),
    ).toEqual([]);
  });

  test("finds no hash in a page without scripts", () => {
    expect(inlineScriptHashes("<p>hello</p>")).toEqual([]);
  });
});

describe("hashesMissingFromPolicy", () => {
  test("is empty when the policy lists the hash", () => {
    expect(
      hashesMissingFromPolicy(INLINE, `script-src 'self' ${INLINE_HASH};`),
    ).toEqual([]);
  });

  test("names the hash the policy lacks", () => {
    expect(hashesMissingFromPolicy(INLINE, "script-src 'self';")).toEqual([
      INLINE_HASH,
    ]);
  });
});
