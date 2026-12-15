import { z } from "zod";

export const QUALITY_LEVELS = ["low", "medium", "high", "ultra"] as const;
export const ASPECT_RATIOS = [
  "16:9",
  "9:16",
  "1:1",
  "4:3",
  "3:4",
  "21:9",
] as const;
export const SHOT_TYPES = [
  "wide",
  "medium",
  "close-up",
  "extreme close-up",
] as const;
/** Camera motion types MiniMax H3 knows. */
export const CAMERA_MOVEMENTS = [
  "static",
  "push in",
  "pull out",
  "zoom in",
  "zoom out",
  "pan left",
  "pan right",
  "truck left",
  "truck right",
  "tilt up",
  "tilt down",
  "pedestal up",
  "pedestal down",
  "arc",
  "tracking",
  "shake slightly",
  "shake strongly",
  "POV",
  "roll clockwise",
  "roll counterclockwise",
] as const;
/** Movements saved by earlier versions, and the H3 movement that replaces each. */
export const LEGACY_CAMERA_MOVEMENTS: Readonly<
  Record<string, (typeof CAMERA_MOVEMENTS)[number]>
> = {
  "dolly in": "push in",
  "dolly out": "pull out",
};
export const CAMERA_AMPLITUDES = ["small", "normal", "large"] as const;
export const CAMERA_SPEEDS = ["slow", "normal", "fast"] as const;
/** Ambient is heard in the scene; music is background music only the audience hears. */
export const SOUND_KINDS = ["ambient", "music"] as const;
export const CONTINUITY_MODES = ["frameChain", "reference"] as const;
/** How a Scene joins the previous one: seamless is the invisible crossfade inside a Scene. */
export const SCENE_TRANSITIONS = [
  "seamless",
  "cut",
  "crossfade",
  "fadeThroughBlack",
] as const;

const id = z.string().min(1);
const seconds = z.number().nonnegative();

export const invokeModelIdentifierSchema = z.object({
  key: z.string(),
  hash: z.string(),
  name: z.string(),
  base: z.string(),
  type: z.string(),
});

export const loraSchema = z.object({
  id,
  name: z.string(),
  weight: z.number(),
  invokeModel: invokeModelIdentifierSchema.optional(),
});

export const characterSchema = z.object({
  id,
  name: z.string(),
  appearance: z.string(),
  voice: z.string(),
  language: z.string(),
  referenceImageId: z.string().optional(),
  loras: z.array(loraSchema),
  /** A voice only, such as a narrator: never shown, and every line it speaks is a voiceover. */
  offScreen: z.boolean().optional(),
});

export const timedItemSchema = z.object({
  id,
  startSec: seconds,
  endSec: seconds,
});

export const dialogueLineSchema = timedItemSchema.extend({
  speakerId: z.string(),
  addresseeId: z.string().optional(),
  text: z.string(),
  language: z.string(),
  tone: z.string(),
  /** The speaker is heard but its lips do not move. */
  voiceover: z.boolean().optional(),
});

export const soundSchema = timedItemSchema.extend({
  description: z.string(),
  /** Undefined means ambient. */
  kind: z.enum(SOUND_KINDS).optional(),
});

/** Background music on the Film's own time, so one piece can play across Scenes. */
export const filmMusicSchema = timedItemSchema.extend({
  description: z.string(),
});

export const cameraMoveSchema = timedItemSchema.extend({
  shotType: z.enum(SHOT_TYPES),
  movement: z.preprocess(
    (value) =>
      typeof value === "string"
        ? (LEGACY_CAMERA_MOVEMENTS[value] ?? value)
        : value,
    z.enum(CAMERA_MOVEMENTS),
  ),
  /** Undefined means normal. */
  amplitude: z.enum(CAMERA_AMPLITUDES).optional(),
  /** Undefined means normal. */
  speed: z.enum(CAMERA_SPEEDS).optional(),
});

export const sceneTransitionSchema = z.object({
  kind: z.enum(SCENE_TRANSITIONS),
  /** Length of a crossfade or a fade through black; seamless and cut ignore it. */
  durationSec: z.number().positive().optional(),
});

export const sceneSchema = z.object({
  id,
  title: z.string(),
  description: z.string(),
  durationSec: z.number().positive(),
  /** Overrides the Film Style; undefined keeps the Film Style, "" means no Style. */
  style: z.string().optional(),
  startImageId: z.string().optional(),
  /** How this Scene joins the previous one; undefined means seamless. */
  transition: sceneTransitionSchema.optional(),
  characterIds: z.array(z.string()),
  dialogueLines: z.array(dialogueLineSchema),
  sounds: z.array(soundSchema),
  cameraMoves: z.array(cameraMoveSchema),
});

/** A saved Segment Prompt, tied to its Scene so that it stays there when other Scenes change. */
export const segmentPromptSchema = z.object({
  sceneId: z.string().optional(),
  /** Which Segment of its Scene, counted from 0. */
  scenePart: z.number().int().nonnegative().optional(),
  /** Films saved before prompts were tied to Scenes; `upgradeFilm` turns it into sceneId and scenePart. */
  segmentIndex: z.number().int().nonnegative().optional(),
  fingerprint: z.string(),
  text: z.string(),
  editedByUser: z.boolean(),
});

export const filmSchema = z.object({
  id,
  title: z.string(),
  durationSec: z.number().positive(),
  quality: z.enum(QUALITY_LEVELS),
  aspectRatio: z.enum(ASPECT_RATIOS),
  continuityMode: z.enum(CONTINUITY_MODES),
  /** Look of the whole Film, put at the start of every Segment Prompt. */
  style: z.string().optional(),
  seed: z.number().int().nonnegative(),
  useTurboLora: z.boolean(),
  loras: z.array(loraSchema),
  characters: z.array(characterSchema),
  scenes: z.array(sceneSchema),
  /** Background music in Film seconds; undefined in Films saved before it existed. */
  music: z.array(filmMusicSchema).optional(),
  segmentPrompts: z.array(segmentPromptSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type QualityLevel = (typeof QUALITY_LEVELS)[number];
export type AspectRatio = (typeof ASPECT_RATIOS)[number];
export type ShotType = (typeof SHOT_TYPES)[number];
export type CameraMovement = (typeof CAMERA_MOVEMENTS)[number];
export type CameraAmplitude = (typeof CAMERA_AMPLITUDES)[number];
export type CameraSpeed = (typeof CAMERA_SPEEDS)[number];
export type SoundKind = (typeof SOUND_KINDS)[number];
export type ContinuityMode = (typeof CONTINUITY_MODES)[number];
export type SceneTransitionKind = (typeof SCENE_TRANSITIONS)[number];
export type SceneTransition = z.infer<typeof sceneTransitionSchema>;
export type InvokeModelIdentifier = z.infer<typeof invokeModelIdentifierSchema>;
export type Lora = z.infer<typeof loraSchema>;
export type Character = z.infer<typeof characterSchema>;
export type TimedItem = z.infer<typeof timedItemSchema>;
export type DialogueLine = z.infer<typeof dialogueLineSchema>;
export type Sound = z.infer<typeof soundSchema>;
export type FilmMusic = z.infer<typeof filmMusicSchema>;
export type CameraMove = z.infer<typeof cameraMoveSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type SegmentPrompt = z.infer<typeof segmentPromptSchema>;
export type Film = z.infer<typeof filmSchema>;
