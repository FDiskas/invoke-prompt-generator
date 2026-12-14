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

export function resolveSegments(film: Film): ResolvedSegment[] {
  return deriveSegments(film).map((segment) => {
    const context = buildSegmentContext(film, segment);
    const fingerprint = segmentFingerprint(context);
    const saved = film.segmentPrompts.find(
      (prompt) => prompt.segmentIndex === segment.index,
    );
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

/** Saves `text` as the prompt of one Segment, replacing any older prompt for it. */
export function withSegmentPrompt(
  film: Film,
  prompt: SegmentPrompt,
): SegmentPrompt[] {
  return [
    ...film.segmentPrompts.filter(
      (saved) => saved.segmentIndex !== prompt.segmentIndex,
    ),
    prompt,
  ].sort((a, b) => a.segmentIndex - b.segmentIndex);
}

/** Drops the saved prompt of one Segment, so it falls back to the template. */
export function withoutSegmentPrompt(
  film: Film,
  segmentIndex: number,
): SegmentPrompt[] {
  return film.segmentPrompts.filter(
    (saved) => saved.segmentIndex !== segmentIndex,
  );
}

/** Marks a stale prompt as current without changing its text. */
export function keepSegmentPrompt(
  film: Film,
  resolved: ResolvedSegment,
): SegmentPrompt[] {
  return withSegmentPrompt(film, {
    segmentIndex: resolved.segment.index,
    fingerprint: resolved.fingerprint,
    text: resolved.prompt,
    editedByUser: resolved.editedByUser,
  });
}
