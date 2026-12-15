import { describe, expect, test } from "bun:test";
import { filmHash, filmIdFromHash } from "./filmRoute";

describe("filmIdFromHash", () => {
  test("reads the Film id", () => {
    expect(filmIdFromHash("#/film/abc-123")).toBe("abc-123");
  });

  test("gives no id for an empty hash", () => {
    expect(filmIdFromHash("")).toBeUndefined();
  });

  test("gives no id for a hash without an id", () => {
    expect(filmIdFromHash("#/film/")).toBeUndefined();
  });

  test("gives no id for another hash", () => {
    expect(filmIdFromHash("#settings")).toBeUndefined();
  });

  test("reads back an id that needed encoding", () => {
    expect(filmIdFromHash(filmHash("a b/c"))).toBe("a b/c");
  });
});
