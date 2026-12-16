import { createCharacter, createFilm, createScene } from "../factories";
import type { Character, Film, Scene } from "../schema";
import { line, music, shot, sound } from "./builders";

interface CactusCast {
  spike: Character;
  bobby: Character;
}

function cactusCast(): CactusCast {
  return {
    spike: {
      ...createCharacter("Spike"),
      appearance:
        "A tiny round green cactus about 10 cm tall with big glossy black eyes, rosy cheeks, two short stubby arms and soft white spines, sitting in a small terracotta pot with a chipped rim",
      voice:
        "A small, high, shy boyish voice that speeds up when he gets excited",
    },
    bobby: {
      ...createCharacter("Bobby"),
      appearance:
        "A shiny red heart-shaped balloon about 25 cm tall with a simple drawn smiling face, two dot eyes and a curly white string",
      voice: "A squeaky, bubbly, very cheerful voice",
    },
  };
}

function windowsillScene({ spike, bobby }: CactusCast): Scene {
  return {
    ...createScene("The windowsill", 8),
    description:
      'Spike sits in his pot on a sunny white windowsill next to an open window, a blue sky and green leaves outside. Bold white caption text with a black outline at the top of the frame reads "WHEN YOU JUST NEED A HUG". Bobby floats in through the open window, bumps the frame and bobs in front of Spike, who looks up at him with shining eyes.',
    characterIds: [spike.id, bobby.id],
    dialogueLines: [
      line({
        speaker: spike,
        addressee: bobby,
        startSec: 2,
        endSec: 4,
        text: "Hi! Can I... hug you?",
        tone: "shy, hopeful",
      }),
      line({
        speaker: bobby,
        addressee: spike,
        startSec: 5,
        endSec: 7,
        text: "Sure! Everyone loves hugs!",
        tone: "cheerful",
      }),
    ],
    sounds: [
      sound(
        { startSec: 0, endSec: 8 },
        "Birds chirping outside, a light breeze through the open window",
      ),
      sound(
        { startSec: 1, endSec: 1.6 },
        "A soft rubbery squeak as the balloon bumps the window frame",
      ),
    ],
    cameraMoves: [
      shot({
        startSec: 0,
        endSec: 4.5,
        shotType: "close-up",
        movement: "push in",
        amplitude: "small",
        speed: "slow",
      }),
      shot({
        startSec: 4.5,
        endSec: 8,
        shotType: "medium",
        movement: "static",
      }),
    ],
  };
}

function hugScene({ spike, bobby }: CactusCast): Scene {
  return {
    ...createScene("The hug", 7),
    transition: { kind: "cut" },
    description:
      'Spike stretches his stubby arms wide and squeezes Bobby in a big hug. His spines press into the balloon and it bursts with a loud pop into a cloud of red confetti. Spike freezes with wide eyes as the confetti drifts down onto his pot. Bold white caption text with a black outline at the top of the frame reads "PLOT TWIST".',
    characterIds: [spike.id, bobby.id],
    dialogueLines: [
      line({
        speaker: spike,
        startSec: 5,
        endSec: 6.2,
        text: "...Oops.",
        tone: "tiny, guilty",
      }),
    ],
    sounds: [
      sound(
        { startSec: 0, endSec: 7 },
        "Birds chirping outside, a light breeze through the open window",
      ),
      sound({ startSec: 3, endSec: 3.4 }, "A loud, sharp balloon pop"),
      sound(
        { startSec: 3.4, endSec: 5 },
        "Paper confetti rustles as it falls",
      ),
    ],
    cameraMoves: [
      shot({
        startSec: 0,
        endSec: 3,
        shotType: "medium",
        movement: "push in",
        amplitude: "small",
        speed: "slow",
      }),
      shot({
        startSec: 3,
        endSec: 4,
        shotType: "medium",
        movement: "shake strongly",
        speed: "fast",
      }),
      shot({
        startSec: 4,
        endSec: 7,
        shotType: "extreme close-up",
        movement: "static",
      }),
    ],
  };
}

/**
 * 15 s vertical 3D-animated comedy short, 9:16: on-screen captions, a hook, a pop on the beat,
 * camera shake, and two music cues that change at the punchline.
 */
export function createCactusHugFilm(): Film {
  const cast = cactusCast();
  return {
    ...createFilm("Example: Spike wants a hug"),
    durationSec: 15,
    aspectRatio: "9:16",
    quality: "ultra",
    style:
      "3D CG animated, soft clay-like textures, bright pastel colors, warm morning sunlight",
    characters: [cast.spike, cast.bobby],
    scenes: [windowsillScene(cast), hugScene(cast)],
    music: [
      music(
        { startSec: 0, endSec: 11 },
        "A bouncy ukulele and glockenspiel melody at about 120 BPM with light hand claps, no vocals",
      ),
      music(
        { startSec: 11.5, endSec: 15 },
        "Right after the balloon pop the melody stops, and a comic muted trombone plays three slow falling notes, then silence",
      ),
    ],
  };
}
