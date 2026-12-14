import { type Film, LEGACY_CAMERA_MOVEMENTS } from "./schema";

/** Brings a Film saved by an earlier version up to the current schema. */
export function upgradeFilm(film: Film): Film {
  return {
    ...film,
    scenes: film.scenes.map((scene) => ({
      ...scene,
      cameraMoves: scene.cameraMoves.map((move) => ({
        ...move,
        movement: LEGACY_CAMERA_MOVEMENTS[move.movement] ?? move.movement,
      })),
    })),
  };
}
