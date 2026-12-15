import { describe, expect, test } from "bun:test";
import { formatRelativeTime } from "./relativeTime";

const NOW = new Date("2026-12-15T12:00:00Z");

function ago(milliseconds: number): string {
  return formatRelativeTime(new Date(NOW.getTime() - milliseconds), NOW, "en");
}

describe("formatRelativeTime", () => {
  test("says now for less than a minute", () => {
    expect(ago(59_000)).toBe("now");
  });

  test("counts minutes from exactly one minute", () => {
    expect(ago(60_000)).toBe("1 minute ago");
  });

  test("counts hours", () => {
    expect(ago(2 * 3_600_000)).toBe("2 hours ago");
  });

  test("says yesterday for one day", () => {
    expect(ago(24 * 3_600_000)).toBe("yesterday");
  });

  test("counts weeks", () => {
    expect(ago(14 * 24 * 3_600_000)).toBe("2 weeks ago");
  });

  test("counts years", () => {
    expect(ago(400 * 24 * 3_600_000)).toBe("last year");
  });
});
