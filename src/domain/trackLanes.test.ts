import { describe, expect, test } from "bun:test";
import type { TimedItem } from "./schema";
import { dialogueLanes, linesInLane, stackInLanes } from "./trackLanes";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";

function item(id: string, startSec: number, endSec: number): TimedItem {
  return { id, startSec, endSec };
}

describe("stackInLanes", () => {
  test("no items need no lanes", () => {
    expect(stackInLanes([]).laneCount).toBe(0);
  });

  test("items that follow each other share one lane", () => {
    const stacked = stackInLanes([item("a", 0, 4), item("b", 4, 8)]);
    expect(stacked.laneCount).toBe(1);
  });

  test("an overlapping item goes to the next lane", () => {
    const stacked = stackInLanes([item("a", 0, 4), item("b", 2, 6)]);
    expect(stacked.laneOf.get("b")).toBe(1);
  });

  test("a lane is reused when it is free again", () => {
    const stacked = stackInLanes([
      item("a", 0, 4),
      item("b", 2, 9),
      item("c", 5, 7),
    ]);
    expect(stacked.laneOf.get("c")).toBe(0);
  });

  test("the lanes do not depend on the item order", () => {
    const stacked = stackInLanes([item("late", 2, 6), item("early", 0, 4)]);
    expect(stacked.laneOf.get("early")).toBe(0);
  });
});

describe("dialogueLanes", () => {
  test("a Film without Characters has one row", () => {
    expect(dialogueLanes(filmWithScenes([5]))).toEqual([{}]);
  });

  test("each Character gets a row", () => {
    const film = withCharacter(
      withCharacter(filmWithScenes([5]), "Jonas"),
      "Marija",
    );
    expect(dialogueLanes(film).map((lane) => lane.speaker?.name)).toEqual([
      "Jonas",
      "Marija",
    ]);
  });

  test("lines of a removed speaker get an extra row", () => {
    const film = updateScene(withCharacter(filmWithScenes([5]), "Jonas"), 0, {
      dialogueLines: [dialogueLine("gone", 0, 2)],
    });
    expect(dialogueLanes(film)).toHaveLength(2);
  });
});

describe("linesInLane", () => {
  const base = withCharacter(
    withCharacter(filmWithScenes([10]), "Jonas"),
    "Marija",
  );
  const [jonas, marija] = base.characters;
  const lines = [
    { ...dialogueLine(jonas?.id ?? "", 0, 2), id: "jonas-line" },
    { ...dialogueLine(marija?.id ?? "", 2, 4), id: "marija-line" },
    { ...dialogueLine("gone", 4, 6), id: "orphan-line" },
  ];

  test("a speaker row holds only that speaker's lines", () => {
    expect(
      linesInLane(base, lines, { speaker: marija }).map((line) => line.id),
    ).toEqual(["marija-line"]);
  });

  test("the row without a speaker holds lines of removed speakers", () => {
    expect(linesInLane(base, lines, {}).map((line) => line.id)).toEqual([
      "orphan-line",
    ]);
  });
});
