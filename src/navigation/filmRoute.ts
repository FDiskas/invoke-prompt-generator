const FILM_HASH_PREFIX = "#/film/";

/** The Film id in a location hash such as "#/film/abc", or undefined for the catalog. */
export function filmIdFromHash(hash: string): string | undefined {
  if (!hash.startsWith(FILM_HASH_PREFIX)) return undefined;
  const filmId = decodeURIComponent(hash.slice(FILM_HASH_PREFIX.length));
  return filmId === "" ? undefined : filmId;
}

export function filmHash(filmId: string): string {
  return `${FILM_HASH_PREFIX}${encodeURIComponent(filmId)}`;
}
