import { describe, expect, test } from "bun:test";
import { createExample } from "@/domain/examples/examples";
import {
  buildDemoTimeline,
  filmSecondsAt,
  isPlayingAt,
  mediaSecondsAt,
} from "./demoTimeline";

const timeline = buildDemoTimeline(createExample("midnight-ramen"));

function rowLabelled(label: string) {
  const row = timeline.rows.find((candidate) => candidate.label === label);
  if (!row) {
    throw new Error(`No row ${label}`);
  }
  return row;
}

describe("buildDemoTimeline", () => {
  test("keeps the editor row order", () => {
    expect(timeline.rows.map((row) => row.kind)).toEqual([
      "scenes",
      "camera",
      "dialogue",
      "dialogue",
      "dialogue",
      "sounds",
      "music",
    ]);
  });

  test("gives each speaking character its own row", () => {
    const speakers = timeline.rows
      .filter((row) => row.kind === "dialogue")
      .map((row) => row.label);
    expect(speakers).toEqual(["Leo", "Hana", "Narrator"]);
  });

  test("places scene items in film seconds", () => {
    const hanaLine = rowLabelled("Hana").blocks[0];
    expect(hanaLine).toMatchObject({ startSec: 18.5, endSec: 21 });
  });

  test("names a visible scene join in the scene label", () => {
    expect(rowLabelled("Scenes").blocks.map((block) => block.label)).toEqual([
      "Rain",
      "The counter · cut",
      "The bowl · crossfade",
    ]);
  });

  test("marks narrator lines as voiceover", () => {
    expect(
      rowLabelled("Narrator").blocks.every((block) => block.voiceover),
    ).toBe(true);
  });

  test("stacks overlapping sounds on separate lanes", () => {
    expect(rowLabelled("Sounds").laneCount).toBe(2);
  });

  test("ends at the film length", () => {
    expect(timeline.durationSec).toBe(30);
  });
});

describe("isPlayingAt", () => {
  const block = { id: "b", startSec: 2, endSec: 4 };

  test("includes the start", () => {
    expect(isPlayingAt(block, 2)).toBe(true);
  });

  test("excludes the end, so touching blocks never play together", () => {
    expect(isPlayingAt(block, 4)).toBe(false);
  });
});

describe("filmSecondsAt", () => {
  test("scales video time to film time", () => {
    expect(filmSecondsAt(14.5, 29, 30)).toBe(15);
  });

  test("uses video time as it is while the video length is unknown", () => {
    expect(filmSecondsAt(12, Number.NaN, 30)).toBe(12);
  });

  test("is reversed by mediaSecondsAt", () => {
    expect(mediaSecondsAt(filmSecondsAt(7, 29, 30), 29, 30)).toBeCloseTo(7);
  });
});
