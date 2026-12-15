import {
  createCameraMove,
  createCharacter,
  createDialogueLine,
  createFilm,
  createScene,
  createSound,
  newId,
} from "./factories";
import type { Film } from "./schema";

/**
 * A ready-made 30 second Film a new user can open, edit and export at once,
 * so the first visit does not start from an empty editor.
 */
export function createExampleFilm(): Film {
  const mara = {
    ...createCharacter("Mara"),
    appearance:
      "A woman in her thirties with short dark hair, wearing a yellow raincoat",
    voice: "Warm, clear voice with a slight smile",
  };
  const arrival = {
    ...createScene("Arrival", 15),
    description:
      "Mara steps off a small ferry onto a wet wooden pier at dawn. Mist hangs over the harbor, gulls circle above the boats, and she looks toward the lighthouse at the end of the pier.",
    characterIds: [mara.id],
    dialogueLines: [
      {
        ...createDialogueLine(mara, 4),
        endSec: 8,
        text: "So this is where the map ends.",
      },
    ],
    sounds: [
      {
        ...createSound(0),
        endSec: 15,
        description: "Waves against the pier, distant gulls, a ferry bell",
      },
    ],
    cameraMoves: [
      {
        ...createCameraMove(0),
        endSec: 15,
        shotType: "wide" as const,
        movement: "push in" as const,
        amplitude: "small" as const,
        speed: "slow" as const,
      },
    ],
  };
  const lighthouse = {
    ...createScene("The lighthouse", 15),
    description:
      "Mara walks along the pier to the lighthouse door and knocks twice. The door opens slowly, warm light spills onto the wet boards, and she steps inside with a smile.",
    characterIds: [mara.id],
    dialogueLines: [
      {
        ...createDialogueLine(mara, 9),
        endSec: 13,
        text: "Hello? I came about the light.",
      },
    ],
    sounds: [
      {
        ...createSound(0),
        endSec: 15,
        description: "Footsteps on wet wood, two knocks, a creaking door",
      },
    ],
    cameraMoves: [
      {
        ...createCameraMove(0),
        endSec: 15,
        shotType: "medium" as const,
        movement: "tracking" as const,
        speed: "slow" as const,
      },
    ],
  };
  return {
    ...createFilm("Example: The lighthouse"),
    durationSec: 30,
    style:
      "Soft cinematic realism, muted dawn colors, gentle film grain, calm and hopeful mood",
    characters: [mara],
    scenes: [arrival, lighthouse],
    music: [
      {
        id: newId(),
        startSec: 0,
        endSec: 30,
        description:
          "Quiet piano and soft strings, slow and hopeful, no vocals",
      },
    ],
  };
}
