import type { Film } from "../schema";
import { createCactusHugFilm } from "./cactusHug";
import { createHushOneFilm } from "./hushOne";
import { createMidnightRamenFilm } from "./midnightRamen";

/**
 * Ready-made Films a user can open, edit and export at once. The ids are stable: the landing
 * page links to them (`#/example/<id>`) and names its demo videos after them.
 */
const EXAMPLE_FILMS = {
  "midnight-ramen": createMidnightRamenFilm,
  "cactus-hug": createCactusHugFilm,
  "hush-one": createHushOneFilm,
} as const satisfies Record<string, () => Film>;

export type ExampleId = keyof typeof EXAMPLE_FILMS;

/** The example the empty catalog offers. */
export const DEFAULT_EXAMPLE_ID: ExampleId = "midnight-ramen";

export const EXAMPLE_IDS = Object.keys(EXAMPLE_FILMS) as ExampleId[];

export function isExampleId(id: string): id is ExampleId {
  return Object.hasOwn(EXAMPLE_FILMS, id);
}

/** A new copy of the example, with its own ids. */
export function createExample(id: ExampleId): Film {
  return EXAMPLE_FILMS[id]();
}
