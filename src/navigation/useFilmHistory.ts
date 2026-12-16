import { useEffect, useState } from "react";
import { type ExampleId, isExampleId } from "@/domain/examples/examples";
import { useAppStore } from "@/state/appStore";
import { exampleIdFromHash, filmHash, filmIdFromHash } from "./filmRoute";

interface FilmHistoryState {
  filmId: string;
}

function isFilmEntry(state: unknown): state is FilmHistoryState {
  return typeof state === "object" && state !== null && "filmId" in state;
}

function catalogUrl(): string {
  return `${window.location.pathname}${window.location.search}`;
}

/**
 * Follows a "#/example/<id>" link: saves a new copy of the example and opens it. The link is
 * replaced by the catalog URL first, so Back and reload never make a second copy; the Film entry
 * is then pushed like any opened Film. An open Film stays open, so no edits are lost.
 */
async function followExampleLink(
  exampleId: string,
  createExampleFilm: (exampleId: ExampleId) => Promise<void>,
): Promise<void> {
  const openFilmId = useAppStore.getState().film?.id;
  if (openFilmId) {
    const entry: FilmHistoryState = { filmId: openFilmId };
    window.history.replaceState(entry, "", filmHash(openFilmId));
    return;
  }
  window.history.replaceState(null, "", catalogUrl());
  if (isExampleId(exampleId)) {
    await createExampleFilm(exampleId);
  }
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
  const createExampleFilm = useAppStore((state) => state.createExampleFilm);
  const [urlApplied, setUrlApplied] = useState(false);

  useEffect(() => {
    async function followUrl() {
      const exampleId = exampleIdFromHash(window.location.hash);
      if (exampleId) {
        await followExampleLink(exampleId, createExampleFilm);
        return;
      }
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
  }, [openFilm, requestCloseFilm, createExampleFilm]);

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
