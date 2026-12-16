const FILM_HASH_PREFIX = "#/film/";
const EXAMPLE_HASH_PREFIX = "#/example/";

function idAfterPrefix(hash: string, prefix: string): string | undefined {
  if (!hash.startsWith(prefix)) return undefined;
  const id = decodeURIComponent(hash.slice(prefix.length));
  return id === "" ? undefined : id;
}

/** The Film id in a location hash such as "#/film/abc", or undefined for the catalog. */
export function filmIdFromHash(hash: string): string | undefined {
  return idAfterPrefix(hash, FILM_HASH_PREFIX);
}

export function filmHash(filmId: string): string {
  return `${FILM_HASH_PREFIX}${encodeURIComponent(filmId)}`;
}

/**
 * The example id in a hash such as "#/example/midnight-ramen": a link from the landing page that
 * asks the app to save a new copy of that example and open it.
 */
export function exampleIdFromHash(hash: string): string | undefined {
  return idAfterPrefix(hash, EXAMPLE_HASH_PREFIX);
}

export function exampleHash(exampleId: string): string {
  return `${EXAMPLE_HASH_PREFIX}${encodeURIComponent(exampleId)}`;
}
