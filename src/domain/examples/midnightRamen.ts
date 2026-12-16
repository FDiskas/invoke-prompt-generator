import { createCharacter, createFilm, createScene } from "../factories";
import type { Character, Film, Scene } from "../schema";
import { line, music, shot, sound } from "./builders";

interface ExampleCast {
  leo: Character;
  hana: Character;
  narrator: Character;
}

function exampleCast(): ExampleCast {
  return {
    leo: {
      ...createCharacter("Leo"),
      appearance:
        "A man in his twenties, about 180 cm tall with a lean build, a narrow face with light stubble and wet black curly hair, wearing a rain-soaked orange delivery jacket over a black hoodie, dark cargo pants and white sneakers",
      voice:
        "A bright, slightly breathless male voice with a quick pace and a friendly warmth",
    },
    hana: {
      ...createCharacter("Hana"),
      appearance:
        "A woman in her sixties, about 160 cm tall with a small, sturdy build, a round face with deep smile lines and grey hair tied in a low bun under a white cotton headband, wearing a navy indigo apron over a white long-sleeved shirt",
      voice: "A low, husky female voice, calm and dry, speaking slowly",
    },
    narrator: {
      ...createCharacter("Narrator"),
      offScreen: true,
      voice:
        "A deep, warm male narrator voice, close to the microphone, slow and calm",
    },
  };
}

function rainScene({ leo, hana, narrator }: ExampleCast): Scene {
  return {
    ...createScene("Rain", 10),
    description:
      'A narrow back alley at night in heavy rain, puddles on the asphalt reflecting red and teal neon. At the end of the alley a tiny ramen stall glows under a red paper lantern, with a small neon sign reading "RAMEN" above its counter and steam rising into the rain. Hana works behind the counter. Leo rides in on a bicycle through the puddles, brakes hard beside the stall and plants one foot on the wet ground.',
    characterIds: [leo.id, hana.id, narrator.id],
    dialogueLines: [
      line({
        speaker: narrator,
        startSec: 0.5,
        endSec: 3.7,
        text: "In this city, one light always stays on.",
        tone: "calm",
      }),
      line({
        speaker: leo,
        startSec: 7.5,
        endSec: 9,
        text: "Please be open...",
        tone: "breathless",
      }),
    ],
    sounds: [
      sound(
        { startSec: 0, endSec: 10 },
        "Heavy rain on asphalt and tin roofs, distant city traffic",
      ),
      sound(
        { startSec: 3.5, endSec: 4.3 },
        "A bicycle tire splashes through a deep puddle",
      ),
      sound(
        { startSec: 4.8, endSec: 5.6 },
        "Bicycle brakes squeal on wet asphalt",
      ),
    ],
    cameraMoves: [
      shot({
        startSec: 0,
        endSec: 6,
        shotType: "wide",
        movement: "push in",
        amplitude: "small",
        speed: "slow",
      }),
      shot({
        startSec: 6,
        endSec: 10,
        shotType: "medium",
        movement: "arc",
        amplitude: "small",
        speed: "slow",
      }),
    ],
  };
}

function counterScene({ leo, hana }: ExampleCast): Scene {
  return {
    ...createScene("The counter", 12),
    transition: { kind: "cut" },
    description:
      "Inside the ramen stall under warm yellow light, steam rises from a large pot of broth. Hana slices green onions on a worn wooden board with fast, precise knife strokes. Leo sits down on a stool at the counter, rain dripping from his jacket. Hana glances up at him without stopping her knife.",
    characterIds: [leo.id, hana.id],
    dialogueLines: [
      line({
        speaker: leo,
        startSec: 4.5,
        endSec: 6.5,
        text: "Are you still open?",
        tone: "hopeful",
      }),
      line({
        speaker: hana,
        addressee: leo,
        startSec: 8.5,
        endSec: 11,
        text: "For you? Five more minutes.",
        tone: "dry",
      }),
    ],
    sounds: [
      sound(
        { startSec: 0, endSec: 12 },
        "Muffled rain on the stall's canvas roof, broth bubbling in a large pot",
      ),
      sound(
        { startSec: 0.3, endSec: 3.3 },
        "Fast knife chops on a wooden cutting board",
      ),
      sound(
        { startSec: 3.8, endSec: 4.4 },
        "A metal stool scrapes on concrete",
      ),
    ],
    cameraMoves: [
      shot({
        startSec: 0,
        endSec: 3.5,
        shotType: "extreme close-up",
        movement: "static",
      }),
      shot({
        startSec: 3.5,
        endSec: 8,
        shotType: "medium",
        movement: "push in",
        amplitude: "small",
        speed: "slow",
      }),
      shot({
        startSec: 8,
        endSec: 12,
        shotType: "close-up",
        movement: "static",
      }),
    ],
  };
}

function bowlScene({ leo, hana, narrator }: ExampleCast): Scene {
  return {
    ...createScene("The bowl", 8),
    transition: { kind: "crossfade", durationSec: 0.5 },
    description:
      "Hana sets a steaming bowl of ramen in front of Leo: golden broth, noodles, a soft-boiled egg and green onions. Leo breaks apart his wooden chopsticks, smiles and takes the first bite. Then the view rises above the stall into the rain, and the little stall glows alone in the dark alley.",
    characterIds: [leo.id, hana.id, narrator.id],
    dialogueLines: [
      line({
        speaker: leo,
        addressee: hana,
        startSec: 1.5,
        endSec: 2.7,
        text: "Thank you, Hana.",
        tone: "warm",
      }),
      line({
        speaker: narrator,
        startSec: 4.5,
        endSec: 7.5,
        text: "And tonight, it stayed on for him.",
        tone: "calm",
      }),
    ],
    sounds: [
      sound(
        { startSec: 0, endSec: 8 },
        "Rain on the canvas roof, broth simmering softly",
      ),
      sound(
        { startSec: 0.5, endSec: 1.2 },
        "A ceramic bowl is set down on a wooden counter",
      ),
      sound(
        { startSec: 2.8, endSec: 3.3 },
        "Wooden chopsticks snap apart",
      ),
    ],
    cameraMoves: [
      shot({
        startSec: 0,
        endSec: 3.5,
        shotType: "close-up",
        movement: "push in",
        amplitude: "small",
        speed: "slow",
      }),
      shot({
        startSec: 3.5,
        endSec: 8,
        shotType: "wide",
        movement: "pedestal up",
        amplitude: "large",
        speed: "slow",
      }),
    ],
  };
}

/**
 * 30 s live-action drama, 16:9: two on-screen Characters and a narrator, cuts between shot types,
 * synced short sounds, Film music, and a cut and a crossfade between Scenes.
 */
export function createMidnightRamenFilm(): Film {
  const cast = exampleCast();
  return {
    ...createFilm("Example: Midnight ramen"),
    durationSec: 30,
    quality: "ultra",
    style:
      "Live-action, cinematic, rainy night lit by red and teal neon, shallow depth of field, light film grain",
    characters: [cast.leo, cast.hana, cast.narrator],
    scenes: [rainScene(cast), counterScene(cast), bowlScene(cast)],
    music: [
      music(
        { startSec: 0, endSec: 30 },
        "A slow lo-fi beat at about 75 BPM: muted electric piano chords over a soft brushed drum pattern and warm round bass at a steady low volume, no vocals",
      ),
    ],
  };
}
