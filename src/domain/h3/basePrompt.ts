import type { SegmentContext } from "../segmentContext";
import { capitalized } from "./phrases";
import {
  backgroundMusic,
  type CharacterNaming,
  describeShots,
  opensNextScene,
  sceneAction,
  shotOneFraming,
  shotOneOpening,
  soundscape,
} from "./shotText";

/** I2VA instruction: the clip starts on the given first frame. */
export const FIRST_FRAME_INSTRUCTION =
  "For the target video, at 0.00 seconds into the target video, <Picture 1> (from [Shot 1]) is fully referenced.";

const BY_NAME: CharacterNaming = {
  introduce: (character) => character.name,
  refer: (name) => name,
};

function keyframeAnchor(context: SegmentContext): string {
  switch (context.start) {
    case "previousSegment":
      return opensNextScene(context)
        ? " It begins from <Picture 1>, the last frame of the previous scene, keeping the characters' appearance, clothing and the lighting; from there the action of this scene begins."
        : " It continues seamlessly from <Picture 1>, keeping the characters' appearance, clothing, positions, lighting and motion.";
    case "sceneImage":
      return " It begins from <Picture 1>, keeping its subjects, composition and lighting.";
    case "text":
      return "";
  }
}

/** H3 base prompt: T2VA from text, or I2VA when the clip starts on a frame. */
export function buildBasePrompt(context: SegmentContext): string {
  const framing = shotOneFraming(context);
  const styled = context.style
    ? `${context.style}, ${framing}`
    : capitalized(framing);
  const opening = shotOneOpening(
    styled,
    keyframeAnchor(context),
    sceneAction(context, BY_NAME),
  );
  const description = describeShots({ context, naming: BY_NAME, opening }).join(
    " ",
  );
  return [
    ...(context.start === "text" ? [] : [FIRST_FRAME_INSTRUCTION]),
    `integrated_multimodal_description: ${description}`,
    `overall_soundscape: ${soundscape(context)}`,
    `non_diegetic_music: ${backgroundMusic(context)}`,
  ].join("\n\n");
}
