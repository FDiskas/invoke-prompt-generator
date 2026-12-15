import { describe, expect, test } from "bun:test";
import type { Film } from "@/domain/schema";
import { filmWithScenes } from "@/domain/testFilm";
import {
  EDIT_MERGE_MS,
  EMPTY_HISTORY,
  type EditHistory,
  MAX_UNDO_STEPS,
  recordEdit,
  redoEdit,
  undoEdit,
} from "./editHistory";

function titled(title: string): Film {
  return { ...filmWithScenes([5]), title };
}

const START = 10_000;

function twoSteps(): EditHistory {
  const first = recordEdit(EMPTY_HISTORY, titled("A"), START);
  return recordEdit(first, titled("B"), START + EDIT_MERGE_MS);
}

describe("recordEdit", () => {
  test("the first edit is one step", () => {
    expect(recordEdit(EMPTY_HISTORY, titled("A"), START).past).toHaveLength(1);
  });

  test("an edit soon after the last one joins its step", () => {
    const first = recordEdit(EMPTY_HISTORY, titled("A"), START);
    const second = recordEdit(first, titled("B"), START + EDIT_MERGE_MS - 1);
    expect(second.past.map((film) => film.title)).toEqual(["A"]);
  });

  test("an edit after the merge time starts a new step", () => {
    expect(twoSteps().past.map((film) => film.title)).toEqual(["A", "B"]);
  });

  test("a new edit clears the redo steps", () => {
    const undone = undoEdit(twoSteps(), titled("C"));
    const edited = undone && recordEdit(undone.history, titled("B"), START * 2);
    expect(edited?.future).toEqual([]);
  });

  test("only the newest steps are kept", () => {
    let history = EMPTY_HISTORY;
    for (let step = 0; step <= MAX_UNDO_STEPS; step++) {
      history = recordEdit(
        history,
        titled(String(step)),
        START + step * EDIT_MERGE_MS,
      );
    }
    expect([history.past.length, history.past[0]?.title]).toEqual([
      MAX_UNDO_STEPS,
      "1",
    ]);
  });
});

describe("undoEdit and redoEdit", () => {
  test("undo returns the Film before the last step", () => {
    expect(undoEdit(twoSteps(), titled("C"))?.film.title).toBe("B");
  });

  test("redo returns the Film that undo replaced", () => {
    const undone = undoEdit(twoSteps(), titled("C"));
    const redone = undone && redoEdit(undone.history, undone.film);
    expect(redone?.film.title).toBe("C");
  });

  test("an edit right after undo starts a new step", () => {
    const undone = undoEdit(twoSteps(), titled("C"));
    const edited =
      undone && recordEdit(undone.history, undone.film, START + EDIT_MERGE_MS);
    expect(edited?.past.map((film) => film.title)).toEqual(["A", "B"]);
  });

  test("there is nothing to undo in an empty history", () => {
    expect(undoEdit(EMPTY_HISTORY, titled("A"))).toBeUndefined();
  });

  test("there is nothing to redo without an undo", () => {
    expect(redoEdit(twoSteps(), titled("C"))).toBeUndefined();
  });
});
