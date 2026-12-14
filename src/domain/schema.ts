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
export const CAMERA_MOVEMENTS = [
  "static",
  "pan left",
  "pan right",
  "tilt up",
  "tilt down",
  "zoom in",
  "zoom out",
  "dolly in",
  "dolly out",
  "tracking",
] as const;
export const CONTINUITY_MODES = ["frameChain", "reference"] as const;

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
});

export const soundSchema = timedItemSchema.extend({
  description: z.string(),
});

export const cameraMoveSchema = timedItemSchema.extend({
  shotType: z.enum(SHOT_TYPES),
  movement: z.enum(CAMERA_MOVEMENTS),
});

export const sceneSchema = z.object({
  id,
  title: z.string(),
  description: z.string(),
  durationSec: z.number().positive(),
  startImageId: z.string().optional(),
  characterIds: z.array(z.string()),
  dialogueLines: z.array(dialogueLineSchema),
  sounds: z.array(soundSchema),
  cameraMoves: z.array(cameraMoveSchema),
});

export const segmentPromptSchema = z.object({
  segmentIndex: z.number().int().nonnegative(),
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
  seed: z.number().int().nonnegative(),
  useTurboLora: z.boolean(),
  loras: z.array(loraSchema),
  characters: z.array(characterSchema),
  scenes: z.array(sceneSchema),
  segmentPrompts: z.array(segmentPromptSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type QualityLevel = (typeof QUALITY_LEVELS)[number];
export type AspectRatio = (typeof ASPECT_RATIOS)[number];
export type ShotType = (typeof SHOT_TYPES)[number];
export type CameraMovement = (typeof CAMERA_MOVEMENTS)[number];
export type ContinuityMode = (typeof CONTINUITY_MODES)[number];
export type InvokeModelIdentifier = z.infer<typeof invokeModelIdentifierSchema>;
export type Lora = z.infer<typeof loraSchema>;
export type Character = z.infer<typeof characterSchema>;
export type TimedItem = z.infer<typeof timedItemSchema>;
export type DialogueLine = z.infer<typeof dialogueLineSchema>;
export type Sound = z.infer<typeof soundSchema>;
export type CameraMove = z.infer<typeof cameraMoveSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type SegmentPrompt = z.infer<typeof segmentPromptSchema>;
export type Film = z.infer<typeof filmSchema>;
