import { createCharacter, createFilm, createScene } from "./factories";
import type { DialogueLine, Film, Scene } from "./schema";

/** Builds a Film whose Scenes fill its duration exactly. Shared by the tests. */
export function filmWithScenes(sceneSeconds: readonly number[]): Film {
  const film = createFilm("Test film");
  const scenes = sceneSeconds.map((seconds, index) =>
    createScene(`Scene ${index + 1}`, seconds),
  );
  return {
    ...film,
    durationSec: sceneSeconds.reduce((sum, seconds) => sum + seconds, 0),
    scenes,
  };
}

export function withCharacter(film: Film, name: string): Film {
  return { ...film, characters: [...film.characters, createCharacter(name)] };
}

export function dialogueLine(
  speakerId: string,
  startSec: number,
  endSec: number,
): DialogueLine {
  return {
    id: `line-${startSec}-${endSec}`,
    startSec,
    endSec,
    speakerId,
    text: "Hello there",
    language: "lt",
    tone: "calm",
  };
}

export function updateScene(
  film: Film,
  index: number,
  change: Partial<Scene>,
): Film {
  return {
    ...film,
    scenes: film.scenes.map((scene, sceneIndex) =>
      sceneIndex === index ? { ...scene, ...change } : scene,
    ),
  };
}
