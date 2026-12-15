import type { Film } from "@/domain/schema";

/** Edits closer together than this are one undo step: a drag or a burst of typing. */
export const EDIT_MERGE_MS = 500;
export const MAX_UNDO_STEPS = 100;

export interface EditHistory {
  /** Earlier Film states, the most recent last. */
  past: readonly Film[];
  /** Undone Film states, the next one to redo last. */
  future: readonly Film[];
  /** Time of the last recorded edit; 0 means the next edit starts a new step. */
  lastEditAt: number;
}

export const EMPTY_HISTORY: EditHistory = {
  past: [],
  future: [],
  lastEditAt: 0,
};

/** Records `before` as an undo step, unless the edit continues the previous one. */
export function recordEdit(
  history: EditHistory,
  before: Film,
  now: number,
): EditHistory {
  const continuesStep =
    history.lastEditAt > 0 && now - history.lastEditAt < EDIT_MERGE_MS;
  const past = continuesStep
    ? history.past
    : [...history.past, before].slice(-MAX_UNDO_STEPS);
  return { past, future: [], lastEditAt: now };
}

export interface HistoryMove {
  history: EditHistory;
  film: Film;
}

/** The Film before the last step; undefined when there is nothing to undo. */
export function undoEdit(
  history: EditHistory,
  current: Film,
): HistoryMove | undefined {
  const film = history.past.at(-1);
  return (
    film && {
      film,
      history: {
        past: history.past.slice(0, -1),
        future: [...history.future, current],
        lastEditAt: 0,
      },
    }
  );
}

/** The Film after the last undone step; undefined when there is nothing to redo. */
export function redoEdit(
  history: EditHistory,
  current: Film,
): HistoryMove | undefined {
  const film = history.future.at(-1);
  return (
    film && {
      film,
      history: {
        past: [...history.past, current],
        future: history.future.slice(0, -1),
        lastEditAt: 0,
      },
    }
  );
}
