import { newId } from "./factories";
import type { Film, FilmMusic } from "./schema";
import { MIN_ITEM_SECONDS } from "./trackPlacement";
import { totalSceneSeconds } from "./validation";

export function filmMusicOf(film: Film): FilmMusic[] {
  return film.music ?? [];
}

function withMusic(film: Film, music: FilmMusic[]): Film {
  return { ...film, music };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** New Film music that plays from `startSec` to the end of the Film. */
export function createFilmMusic(film: Film, startSec: number): FilmMusic {
  return {
    id: newId(),
    startSec,
    endSec: totalSceneSeconds(film),
    description: "",
  };
}

/** Adds Film music inside the Film; undefined when it would be shorter than the minimum. */
export function addFilmMusic(
  film: Film,
  item: FilmMusic,
): { film: Film; itemId: string } | undefined {
  const endOfFilm = totalSceneSeconds(film);
  const startSec = clamp(item.startSec, 0, endOfFilm);
  const endSec = clamp(item.endSec, startSec, endOfFilm);
  if (endSec - startSec < MIN_ITEM_SECONDS) {
    return undefined;
  }
  return {
    film: withMusic(film, [
      ...filmMusicOf(film),
      { ...item, startSec, endSec },
    ]),
    itemId: item.id,
  };
}

export function updateFilmMusic(
  film: Film,
  itemId: string,
  change: Partial<Omit<FilmMusic, "id">>,
): Film {
  return withMusic(
    film,
    filmMusicOf(film).map((item) =>
      item.id === itemId ? { ...item, ...change } : item,
    ),
  );
}

export function removeFilmMusic(film: Film, itemId: string): Film {
  return withMusic(
    film,
    filmMusicOf(film).filter((item) => item.id !== itemId),
  );
}

/** Moves Film music and keeps its length; it stays inside the Film. */
export function moveFilmMusic(
  film: Film,
  itemId: string,
  startSec: number,
): Film {
  const item = filmMusicOf(film).find((candidate) => candidate.id === itemId);
  if (!item) {
    return film;
  }
  const lengthSec = item.endSec - item.startSec;
  const start = clamp(
    startSec,
    0,
    Math.max(0, totalSceneSeconds(film) - lengthSec),
  );
  return updateFilmMusic(film, itemId, {
    startSec: start,
    endSec: start + lengthSec,
  });
}

/** Changes where Film music ends, between its minimum length and the end of the Film. */
export function resizeFilmMusic(
  film: Film,
  itemId: string,
  endSec: number,
): Film {
  const item = filmMusicOf(film).find((candidate) => candidate.id === itemId);
  if (!item) {
    return film;
  }
  return updateFilmMusic(film, itemId, {
    endSec: clamp(
      endSec,
      item.startSec + MIN_ITEM_SECONDS,
      Math.max(item.startSec + MIN_ITEM_SECONDS, totalSceneSeconds(film)),
    ),
  });
}

/** Scene starts, the Film end, and the edges of other Film music: where Film music snaps. */
export function filmMusicSnapPoints(
  film: Film,
  excludeItemId?: string,
): number[] {
  const sceneEdges = film.scenes.reduce<number[]>(
    (edges, scene) => [...edges, (edges.at(-1) ?? 0) + scene.durationSec],
    [0],
  );
  const musicEdges = filmMusicOf(film)
    .filter((item) => item.id !== excludeItemId)
    .flatMap((item) => [item.startSec, item.endSec]);
  return [...new Set([...sceneEdges, ...musicEdges])];
}

/** The part of each Film music inside a clip, in seconds from the clip start. */
export function filmMusicInClip(
  film: Film,
  clip: { startSec: number; endSec: number },
): { fromSec: number; toSec: number; description: string }[] {
  return filmMusicOf(film)
    .filter(
      (item) => item.startSec < clip.endSec && item.endSec > clip.startSec,
    )
    .map((item) => ({
      fromSec: Math.max(item.startSec, clip.startSec) - clip.startSec,
      toSec: Math.min(item.endSec, clip.endSec) - clip.startSec,
      description: item.description,
    }));
}
