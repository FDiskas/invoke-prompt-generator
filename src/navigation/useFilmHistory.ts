import { useEffect, useState } from "react";
import { useAppStore } from "@/state/appStore";
import { filmHash, filmIdFromHash } from "./filmRoute";

interface FilmHistoryState {
  filmId: string;
}

function isFilmEntry(state: unknown): state is FilmHistoryState {
  return typeof state === "object" && state !== null && "filmId" in state;
}

function catalogUrl(): string {
  return `${window.location.pathname}${window.location.search}`;
}

/** Back was pressed, but the Film stays open until the user saves or discards its edits. */
function keepOpenFilmInUrl(): void {
  const filmId = useAppStore.getState().film?.id;
  if (filmId) {
    const entry: FilmHistoryState = { filmId };
    window.history.pushState(entry, "", filmHash(filmId));
  }
}

/**
 * Keeps the open Film in the URL hash and the browser history: Back closes the
 * Film, Forward and reload open it again, and the editor's own back button
 * leaves no extra history entry.
 */
export function useFilmHistory(): void {
  const filmId = useAppStore((state) => state.film?.id);
  const openFilm = useAppStore((state) => state.openFilm);
  const requestCloseFilm = useAppStore((state) => state.requestCloseFilm);
  const [urlApplied, setUrlApplied] = useState(false);

  useEffect(() => {
    async function followUrl() {
      const wanted = filmIdFromHash(window.location.hash);
      if (wanted === useAppStore.getState().film?.id) return;
      if (!wanted) {
        await requestCloseFilm();
        keepOpenFilmInUrl();
        return;
      }
      await openFilm(wanted);
      if (useAppStore.getState().film?.id !== wanted) {
        window.history.replaceState(null, "", catalogUrl());
      }
    }
    void followUrl().finally(() => setUrlApplied(true));
    const onPopState = () => void followUrl();
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [openFilm, requestCloseFilm]);

  useEffect(() => {
    if (!urlApplied || filmId === filmIdFromHash(window.location.hash)) {
      return;
    }
    if (filmId) {
      const entry: FilmHistoryState = { filmId };
      window.history.pushState(entry, "", filmHash(filmId));
    } else if (isFilmEntry(window.history.state)) {
      window.history.back();
    } else {
      window.history.replaceState(null, "", catalogUrl());
    }
  }, [urlApplied, filmId]);
}
