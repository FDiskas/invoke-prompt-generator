/**
 * Ready phrases for music and sound descriptions. They follow the H3 guide: music by
 * instruments, tempo, rhythm and volume changes, never by mood; sounds as ambience, physical
 * action sounds and non-verbal human sounds. The phrases stay English, as the prompt does.
 */
export interface PhraseGroup {
  id: PhraseGroupId;
  phrases: readonly string[];
}

export type PhraseGroupId =
  | "instruments"
  | "tempo"
  | "rhythm"
  | "dynamics"
  | "ambience"
  | "actions"
  | "human";

export const MUSIC_PHRASES: readonly PhraseGroup[] = [
  {
    id: "instruments",
    phrases: [
      "solo piano",
      "acoustic guitar",
      "low strings",
      "cello",
      "violin",
      "upright bass",
      "soft drums",
      "brass",
      "flute",
      "synth pad",
      "electronic pulse",
      "wordless choir",
    ],
  },
  {
    id: "tempo",
    phrases: ["slow tempo", "moderate tempo", "fast tempo"],
  },
  {
    id: "rhythm",
    phrases: [
      "sparse notes",
      "sustained notes",
      "steady beat",
      "pulsing rhythm",
      "syncopated rhythm",
    ],
  },
  {
    id: "dynamics",
    phrases: [
      "fades in",
      "gradually gets louder",
      "builds to a peak",
      "gradually gets quieter",
      "fades out at the end",
      "ends abruptly",
    ],
  },
];

export const SOUND_PHRASES: readonly PhraseGroup[] = [
  {
    id: "ambience",
    phrases: [
      "steady rain",
      "wind",
      "distant traffic",
      "birdsong",
      "crowd murmur",
      "ocean waves",
      "low room ambience",
      "fire crackles",
      "clock ticks",
    ],
  },
  {
    id: "actions",
    phrases: [
      "footsteps",
      "door creaks open",
      "door closes",
      "glasses clink",
      "paper rustles",
      "fabric rustles",
      "keyboard typing",
      "phone rings",
      "car engine",
      "dog barks",
      "thunder",
    ],
  },
  {
    id: "human",
    phrases: ["soft breathing", "heavy panting", "a sigh", "laughter"],
  },
];
