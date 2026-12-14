import { buildBasePrompt } from "./h3/basePrompt";
import {
  buildReferencePrompt,
  hasReferences,
  referenceLabels,
} from "./h3/referencePrompt";
import type { SegmentContext } from "./segmentContext";

/**
 * Builds a Segment Prompt in the MiniMax H3 format from the Timeline alone, without a Prompt Assistant:
 * Ref2VA sections in reference mode, else T2VA or I2VA.
 */
export function buildTemplatePrompt(context: SegmentContext): string {
  const labels = referenceLabels(context);
  return context.continuityMode === "reference" && hasReferences(labels)
    ? buildReferencePrompt(context, labels)
    : buildBasePrompt(context);
}
