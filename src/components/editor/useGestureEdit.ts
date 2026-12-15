import { useRef } from "react";
import type { Film } from "@/domain/schema";
import { useAppStore } from "@/state/appStore";

/**
 * Edits the Film from the state it had when a gesture (a drag or typing in a field) began. Every
 * edit shortens items to fit the Scenes, so a Scene made shorter and then longer again in one
 * gesture gets back what the shorter length cut off.
 */
export function useGestureEdit() {
  const editFilm = useAppStore((state) => state.editFilm);
  const start = useRef<Film | undefined>(undefined);
  return {
    edit(change: (film: Film) => Film) {
      start.current ??= useAppStore.getState().film;
      const film = start.current;
      if (film) {
        editFilm(() => change(film));
      }
    },
    end() {
      start.current = undefined;
    },
  };
}
