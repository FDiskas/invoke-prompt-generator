import { buildTemplatePrompt } from "./promptTemplate";
import type { Film, SegmentPrompt } from "./schema";
import {
  buildSegmentContext,
  type SegmentContext,
  segmentFingerprint,
} from "./segmentContext";
import { deriveSegments, type Segment } from "./segmentation";

/** `template`: no saved prompt; `current`: saved prompt matches the Timeline; `stale`: Timeline changed since. */
export type SegmentPromptStatus = "template" | "current" | "stale";

export interface ResolvedSegment {
  segment: Segment;
  context: SegmentContext;
  fingerprint: string;
  prompt: string;
  status: SegmentPromptStatus;
  editedByUser: boolean;
}

/**
 * Which Segment a saved prompt belongs to: a part of one Scene. A Film-wide Segment number would
 * hand the prompt to another Scene as soon as an earlier Scene gains or loses a Segment.
 */
export interface SegmentKey {
  sceneId: string;
  scenePart: number;
}

export type KeyedSegmentPrompt = SegmentKey &
  Pick<SegmentPrompt, "fingerprint" | "text" | "editedByUser">;

export function segmentKey(segment: Segment): SegmentKey {
  return { sceneId: segment.sceneId, scenePart: segment.scenePart.index };
}

function belongsTo(saved: SegmentPrompt, key: SegmentKey): boolean {
  return saved.sceneId === key.sceneId && saved.scenePart === key.scenePart;
}

export function resolveSegments(film: Film): ResolvedSegment[] {
  return deriveSegments(film).map((segment) => {
    const context = buildSegmentContext(film, segment);
    const fingerprint = segmentFingerprint(context);
    const key = segmentKey(segment);
    const saved = film.segmentPrompts.find((prompt) => belongsTo(prompt, key));
    if (!saved) {
      const prompt = buildTemplatePrompt(context);
      return {
        segment,
        context,
        fingerprint,
        prompt,
        status: "template",
        editedByUser: false,
      };
    }
    const status = saved.fingerprint === fingerprint ? "current" : "stale";
    return {
      segment,
      context,
      fingerprint,
      prompt: saved.text,
      status,
      editedByUser: saved.editedByUser,
    };
  });
}

/** Saves `prompt` as the prompt of its Segment, replacing any older prompt for it. */
export function withSegmentPrompt(
  film: Film,
  prompt: KeyedSegmentPrompt,
): SegmentPrompt[] {
  return [
    ...film.segmentPrompts.filter((saved) => !belongsTo(saved, prompt)),
    prompt,
  ];
}

/** Drops the saved prompt of one Segment, so it falls back to the template. */
export function withoutSegmentPrompt(
  film: Film,
  key: SegmentKey,
): SegmentPrompt[] {
  return film.segmentPrompts.filter((saved) => !belongsTo(saved, key));
}

/** Marks a stale prompt as current without changing its text. */
export function keepSegmentPrompt(
  film: Film,
  resolved: ResolvedSegment,
): SegmentPrompt[] {
  return withSegmentPrompt(film, {
    ...segmentKey(resolved.segment),
    fingerprint: resolved.fingerprint,
    text: resolved.prompt,
    editedByUser: resolved.editedByUser,
  });
}
