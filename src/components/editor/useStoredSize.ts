import { useState } from "react";

function readSize(storageKey: string): number | undefined {
  const value = Number(localStorage.getItem(storageKey));
  return value > 0 ? value : undefined;
}

/**
 * A panel size in pixels that the user set, kept in localStorage between visits. Undefined means
 * the panel uses its default size.
 */
export function useStoredSize(storageKey: string) {
  const [size, setSize] = useState(() => readSize(storageKey));
  const change = (next: number | undefined) => {
    setSize(next);
    if (next === undefined) {
      localStorage.removeItem(storageKey);
    } else {
      localStorage.setItem(storageKey, String(Math.round(next)));
    }
  };
  return [size, change] as const;
}
