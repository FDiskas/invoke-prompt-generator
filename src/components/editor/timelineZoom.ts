export const MIN_PIXELS_PER_SECOND = 2;
export const MAX_PIXELS_PER_SECOND = 240;

const STORAGE_KEY_PREFIX = "editor.timelineZoom.";

type ZoomStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function clampZoom(pixelsPerSecond: number): number {
  return Math.min(
    MAX_PIXELS_PER_SECOND,
    Math.max(MIN_PIXELS_PER_SECOND, pixelsPerSecond),
  );
}

/** The zoom at which `totalSec` seconds fill `widthPx`; undefined when either is not positive. */
export function fitZoom(widthPx: number, totalSec: number): number | undefined {
  if (widthPx <= 0 || totalSec <= 0) return undefined;
  return clampZoom(widthPx / totalSec);
}

/** The zoom the user last chose for this Film, kept in this browser only. */
export function storedZoom(
  filmId: string,
  storage: ZoomStorage = localStorage,
): number | undefined {
  const value = Number(storage.getItem(STORAGE_KEY_PREFIX + filmId));
  return Number.isFinite(value) && value > 0 ? clampZoom(value) : undefined;
}

export function storeZoom(
  filmId: string,
  pixelsPerSecond: number,
  storage: ZoomStorage = localStorage,
): void {
  storage.setItem(STORAGE_KEY_PREFIX + filmId, String(pixelsPerSecond));
}

/** Forgets the chosen zoom, so the Film fits the width again next time. */
export function forgetZoom(
  filmId: string,
  storage: ZoomStorage = localStorage,
): void {
  storage.removeItem(STORAGE_KEY_PREFIX + filmId);
}
