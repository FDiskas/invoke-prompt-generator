import type { CameraAmplitude, CameraSpeed } from "../schema";

const SECONDS_PER_MINUTE = 60;
const TIMESTAMP_DECIMALS = 3;

/** Cut time in the H3 form MM:SS.mmm, e.g. 00:03.500. */
export function timestamp(seconds: number): string {
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const rest = (seconds - minutes * SECONDS_PER_MINUTE).toFixed(
    TIMESTAMP_DECIMALS,
  );
  return `${String(minutes).padStart(2, "0")}:${rest.padStart(6, "0")}`;
}

const SHOT_PHRASES: Readonly<Record<string, string>> = {
  wide: "a wide shot",
  medium: "a medium shot",
  "close-up": "a close-up",
  "extreme close-up": "an extreme close-up",
};

export function shotPhrase(shotType: string | undefined): string | undefined {
  return shotType
    ? (SHOT_PHRASES[shotType] ?? `a ${shotType} shot`)
    : undefined;
}

const MOTION_VERBS: Readonly<Record<string, string>> = {
  static: "holds a static shot",
  "push in": "pushes in",
  "pull out": "pulls out",
  "zoom in": "zooms in",
  "zoom out": "zooms out",
  "pan left": "pans left",
  "pan right": "pans right",
  "truck left": "trucks left",
  "truck right": "trucks right",
  "tilt up": "tilts up",
  "tilt down": "tilts down",
  "pedestal up": "pedestals up",
  "pedestal down": "pedestals down",
  arc: "arcs around the subject",
  tracking: "tracks the moving subject",
  "shake slightly": "shakes slightly",
  "shake strongly": "shakes strongly",
  POV: "shows the subject's POV",
  "roll clockwise": "rolls clockwise",
  "roll counterclockwise": "rolls counterclockwise",
};

/** Movements where amplitude and speed have no meaning. */
const FIXED_MOTIONS: ReadonlySet<string> = new Set([
  "static",
  "POV",
  "shake slightly",
  "shake strongly",
]);

/** Whether amplitude and speed change how this movement looks. */
export function hasAmplitudeAndSpeed(movement: string): boolean {
  return !FIXED_MOTIONS.has(movement);
}

export interface CameraMotion {
  movement: string;
  amplitude: CameraAmplitude;
  speed: CameraSpeed;
}

/** Camera motion as H3 writes it: motion type, then amplitude and speed when they are not normal. */
export function cameraMotion({
  movement,
  amplitude,
  speed,
}: CameraMotion): string {
  const verb = MOTION_VERBS[movement] ?? movement;
  if (!hasAmplitudeAndSpeed(movement)) {
    return verb;
  }
  const withAmplitude =
    amplitude === "normal" ? "" : ` with ${amplitude} amplitude`;
  const atSpeed = speed === "normal" ? "" : ` at ${speed} speed`;
  return `${verb}${withAmplitude}${atSpeed}`;
}

export function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** Text as one sentence: capital first letter, one final full stop. */
export function asSentence(text: string): string {
  const trimmed = text.trim().replace(/[.\s]+$/, "");
  if (!trimmed) {
    return "";
  }
  const ending = /[!?…]$/.test(trimmed) ? "" : ".";
  return `${capitalized(trimmed)}${ending}`;
}

/** User text placed inside a sentence: no final full stop, and a leading article in lowercase. */
export function inSentence(text: string): string {
  const trimmed = text.trim().replace(/[.\s]+$/, "");
  return /^(A|An|The)\s/.test(trimmed)
    ? `${trimmed.charAt(0).toLowerCase()}${trimmed.slice(1)}`
    : trimmed;
}

/** Spoken words stay as written; only a missing final mark is added. */
export function spokenText(text: string): string {
  const trimmed = text.trim();
  return !trimmed || /[.!?…"»”]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** User text with the noun added when missing and the right article: "deep" → "a deep voice". */
function nounPhrase(text: string, noun: string): string {
  const described = text
    .trim()
    .replace(/[.\s]+$/, "")
    .replace(/^(a|an)\s+/i, "");
  const withNoun = new RegExp(`\\b${noun}\\b`, "i").test(described)
    ? described
    : `${described} ${noun}`;
  return `${/^[aeiou]/i.test(withNoun) ? "an" : "a"} ${withNoun}`;
}

/** "deep, raspy" becomes "a deep, raspy voice"; text that names the voice is kept. */
export function voicePhrase(voice: string): string {
  return nounPhrase(voice, "voice");
}

/** "annoyed" becomes "an annoyed tone"; text that names the tone is kept. */
export function tonePhrase(tone: string): string {
  return nounPhrase(tone, "tone");
}
