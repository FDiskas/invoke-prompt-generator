import { createCharacter, createFilm, createScene } from "../factories";
import type { Character, Film, Scene } from "../schema";
import { line, music, shot, sound } from "./builders";

interface AdCast {
  ava: Character;
  narrator: Character;
}

function adCast(): AdCast {
  return {
    ava: {
      ...createCharacter("Ava"),
      appearance:
        "A woman in her late twenties, about 172 cm tall with a slim athletic build, an oval face with warm brown skin and dark curly hair in a high ponytail, wearing a camel wool coat over a black turtleneck and small gold hoop earrings",
    },
    narrator: {
      ...createCharacter("Narrator"),
      offScreen: true,
      voice:
        "A calm, confident female voice, low and close to the microphone, unhurried",
    },
  };
}

function rushHourScene({ ava, narrator }: AdCast): Scene {
  return {
    ...createScene("Rush hour", 7),
    description:
      "A crowded city crosswalk at rush hour under grey daylight, yellow taxis honking, people pushing past with umbrellas and a road worker running a jackhammer nearby. Ava stands at the curb and winces at the noise. She opens a small matte white charging case, puts a white earbud in each ear and taps the right one with her finger, and the city noise cuts out into total silence.",
    characterIds: [ava.id, narrator.id],
    dialogueLines: [
      line({
        speaker: narrator,
        startSec: 0.4,
        endSec: 2.8,
        text: "The city never stops talking.",
        tone: "calm",
      }),
    ],
    sounds: [
      sound(
        { startSec: 0, endSec: 6.4 },
        "Loud rush-hour traffic, honking horns, a jackhammer and a distant siren",
      ),
      sound(
        { startSec: 3.8, endSec: 4.2 },
        "A small plastic case snaps open with a click",
      ),
      sound(
        { startSec: 6.3, endSec: 6.8 },
        "A soft two-note electronic chime from the earbud",
      ),
    ],
    cameraMoves: [
      shot({
        startSec: 0,
        endSec: 3.5,
        shotType: "wide",
        movement: "shake slightly",
      }),
      shot({
        startSec: 3.5,
        endSec: 7,
        shotType: "close-up",
        movement: "push in",
        amplitude: "small",
        speed: "slow",
      }),
    ],
  };
}

function silenceScene({ ava, narrator }: AdCast): Scene {
  return {
    ...createScene("Silence", 7),
    description:
      "The crosswalk is the same, but now everything is calm: the cars and people around Ava move in gentle slow motion. She closes her eyes, takes a slow breath and smiles, a few curls moving in the wind.",
    characterIds: [ava.id, narrator.id],
    dialogueLines: [
      line({
        speaker: narrator,
        startSec: 3.5,
        endSec: 4.7,
        text: "Until now.",
        tone: "warm",
      }),
    ],
    sounds: [
      sound(
        { startSec: 0, endSec: 7 },
        "Near silence: a soft slow breath and a faint wind",
      ),
    ],
    cameraMoves: [
      shot({
        startSec: 0,
        endSec: 7,
        shotType: "close-up",
        movement: "pull out",
        amplitude: "large",
        speed: "slow",
      }),
    ],
  };
}

function productScene({ narrator }: AdCast): Scene {
  return {
    ...createScene("Hush One", 6),
    transition: { kind: "cut" },
    description:
      'A black studio. Two matte white earbuds float above a glossy black surface and slowly turn, a thin ring of soft white light glowing around each one and their reflections shining below. Clean white text fades in under them reading "HUSH ONE".',
    characterIds: [narrator.id],
    dialogueLines: [
      line({
        speaker: narrator,
        startSec: 1,
        endSec: 3.8,
        text: "Hush One. Turn the city off.",
        tone: "confident",
      }),
    ],
    sounds: [
      sound(
        { startSec: 0.2, endSec: 1 },
        "A soft airy whoosh as the earbuds rise",
      ),
    ],
    cameraMoves: [
      shot({
        startSec: 0,
        endSec: 6,
        shotType: "close-up",
        movement: "arc",
        amplitude: "small",
        speed: "slow",
      }),
    ],
  };
}

/**
 * 20 s product commercial for fictional earbuds, 16:9: the sound tells the story (loud city,
 * then silence), a voice-only narrator, a seamless join, and a cut to a product hero shot with
 * on-screen text. The cut matters: it starts the studio from text, not from the street frame.
 */
export function createHushOneFilm(): Film {
  const cast = adCast();
  return {
    ...createFilm("Example: Hush One commercial"),
    durationSec: 20,
    quality: "ultra",
    style:
      "Live-action commercial, clean soft key light, glossy reflections, shallow depth of field, high contrast",
    characters: [cast.ava, cast.narrator],
    scenes: [rushHourScene(cast), silenceScene(cast), productScene(cast)],
    music: [
      music(
        { startSec: 7, endSec: 20 },
        "A single warm synth pad, joined by slow, clean piano notes at about 70 BPM and a soft sub-bass pulse, no vocals",
      ),
    ],
  };
}
