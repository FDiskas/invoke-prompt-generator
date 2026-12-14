import { estimateDialogueSeconds } from "./dialogue";
import type {
  CameraMove,
  Character,
  DialogueLine,
  Film,
  Lora,
  Scene,
  Sound,
} from "./schema";

const DEFAULT_FILM_SECONDS = 30;
const DEFAULT_SCENE_SECONDS = 10;
const DEFAULT_ITEM_SECONDS = 4;
const MAX_SEED = 2_147_483_647;
export const DEFAULT_LANGUAGE = "en";

export function newId(): string {
  return crypto.randomUUID();
}

export function randomSeed(): number {
  return Math.floor(Math.random() * MAX_SEED);
}

export function createFilm(title: string): Film {
  const now = new Date().toISOString();
  return {
    id: newId(),
    title,
    durationSec: DEFAULT_FILM_SECONDS,
    quality: "low",
    aspectRatio: "16:9",
    continuityMode: "frameChain",
    seed: randomSeed(),
    useTurboLora: true,
    loras: [],
    characters: [],
    scenes: [],
    segmentPrompts: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createScene(
  title: string,
  durationSec = DEFAULT_SCENE_SECONDS,
): Scene {
  return {
    id: newId(),
    title,
    description: "",
    durationSec,
    characterIds: [],
    dialogueLines: [],
    sounds: [],
    cameraMoves: [],
  };
}

export function createCharacter(name: string): Character {
  return {
    id: newId(),
    name,
    appearance: "",
    voice: "",
    language: DEFAULT_LANGUAGE,
    loras: [],
  };
}

export function createLora(name: string): Lora {
  return { id: newId(), name, weight: 1 };
}

export function createDialogueLine(
  speaker: Character,
  startSec: number,
): DialogueLine {
  const text = "";
  return {
    id: newId(),
    startSec,
    endSec: startSec + estimateDialogueSeconds(text),
    speakerId: speaker.id,
    text,
    language: speaker.language,
    tone: "neutral",
  };
}

export function createSound(startSec: number): Sound {
  return {
    id: newId(),
    startSec,
    endSec: startSec + DEFAULT_ITEM_SECONDS,
    description: "",
  };
}

export function createCameraMove(startSec: number): CameraMove {
  return {
    id: newId(),
    startSec,
    endSec: startSec + DEFAULT_ITEM_SECONDS,
    shotType: "medium",
    movement: "static",
  };
}
