import type { SegmentContext } from "../segmentContext";
import {
  backgroundMusic,
  type CharacterNaming,
  describeShots,
  shotOneFraming,
  soundscape,
} from "./shotText";
import { capitalized, inSentence } from "./phrases";
import { planShots } from "./shotPlan";

type Character = SegmentContext["characters"][number];

/** How the previous clip is used: continued, or only kept for continuity after a cut. */
type VideoRole = "continuation" | "continuity";

/**
 * Ref2VA labels in the order the workflow passes the references: the Scene start image is
 * <Picture 1>, then each Character image; the previous clip's tail is <Video 1>.
 */
export interface ReferenceLabels {
  firstFrame?: string;
  subjects: { character: Character; subject: string; picture: string }[];
  video?: VideoRole;
}

export function referenceLabels(context: SegmentContext): ReferenceLabels {
  const firstFrame = context.start === "sceneImage" ? "<Picture 1>" : undefined;
  const firstCharacterPicture = firstFrame ? 2 : 1;
  const subjects = context.characters
    .filter((character) => character.hasReferenceImage)
    .map((character, index) => ({
      character,
      subject: `<Subject ${index + 1}>`,
      picture: `<Picture ${firstCharacterPicture + index}>`,
    }));
  const video: VideoRole | undefined = context.hasPreviousClip
    ? context.start === "previousSegment"
      ? "continuation"
      : "continuity"
    : undefined;
  return { firstFrame, subjects, video };
}

export function hasReferences(labels: ReferenceLabels): boolean {
  return Boolean(labels.firstFrame || labels.video || labels.subjects.length);
}

function subjectDefinitions(
  context: SegmentContext,
  labels: ReferenceLabels,
): string[] {
  const setting = inSentence(context.sceneDescription);
  return [
    ...labels.subjects.map(({ character, subject, picture }) => {
      const appearance = inSentence(character.appearance);
      return `${subject} is ${character.name} in ${picture}${appearance ? `, ${appearance}` : ""}.`;
    }),
    ...(labels.firstFrame
      ? [
          `${labels.firstFrame} is the first frame of [Shot 1]${setting ? `, showing ${setting}` : ""}.`,
        ]
      : []),
    ...(labels.video === "continuation"
      ? [
          "<Video 1> is the end of the previous clip; the target video continues from it.",
        ]
      : []),
    ...(labels.video === "continuity"
      ? [
          "<Video 1> is the end of the previous clip, used only to keep the characters and lighting consistent.",
        ]
      : []),
  ];
}

function taskTypes(labels: ReferenceLabels): string {
  return [
    ...(labels.video === "continuation" ? ["video continuation"] : []),
    ...(labels.firstFrame ? ["keyframe completion"] : []),
    ...(labels.subjects.length > 0 || labels.video === "continuity"
      ? ["reference generation"]
      : []),
  ].join(" + ");
}

function summary(context: SegmentContext, labels: ReferenceLabels): string {
  const setting = inSentence(context.sceneDescription) || "the setting";
  const opening =
    labels.video === "continuation"
      ? "The target video continues the action of <Video 1>"
      : labels.firstFrame
        ? `The target video begins from ${labels.firstFrame}`
        : "The target video is set";
  const subjects = labels.subjects.map(({ subject }) => subject);
  const cast =
    subjects.length === 0
      ? ""
      : ` ${subjects.join(", ")} ${subjects.length === 1 ? "appears" : "appear"} in it.`;
  return `[${taskTypes(labels)}] ${opening} in ${setting}.${cast}`;
}

function retentionAnalysis(
  context: SegmentContext,
  labels: ReferenceLabels,
): string[] {
  const shots = planShots(context)
    .map((shot) => `[Shot ${shot.number}]`)
    .join(", ");
  return [
    ...labels.subjects.map(
      ({ character, subject }) =>
        `${subject} (appears in ${shots}): fully_preserved - ${character.name}'s face, hair and clothing are retained.`,
    ),
    ...(labels.firstFrame
      ? [
          `${labels.firstFrame} ([Shot 1] first frame): fully_preserved - the composition, subjects and lighting of the first frame are retained.`,
        ]
      : []),
    ...(labels.video === "continuation"
      ? [
          "<Video 1> (continuation source): fully_preserved - the action, positions, lighting and ambience continue from its last frame.",
        ]
      : []),
    ...(labels.video === "continuity"
      ? [
          "<Video 1> (continuity reference): weak_reference - only the characters' look and the lighting are kept.",
        ]
      : []),
  ];
}

function naming(labels: ReferenceLabels): CharacterNaming {
  const subjectOf = (name: string) =>
    labels.subjects.find(({ character }) => character.name === name)?.subject;
  return {
    introduce: (character) => {
      const subject = subjectOf(character.name);
      return subject ? `${subject}, ${character.name}` : character.name;
    },
    refer: (name) => subjectOf(name) ?? name,
  };
}

function keyframeAnchor(labels: ReferenceLabels): string {
  if (labels.video === "continuation") {
    return " The shot continues seamlessly from the last frame of <Video 1>, keeping the positions, lighting and motion.";
  }
  return labels.firstFrame ? ` The shot begins from ${labels.firstFrame}.` : "";
}

/** H3 full-reference (Ref2VA) prompt in its six sections. */
export function buildReferencePrompt(
  context: SegmentContext,
  labels: ReferenceLabels,
): string {
  const opening = `${capitalized(shotOneFraming(context))}${keyframeAnchor(labels)}`;
  const shots = describeShots({ context, naming: naming(labels), opening });
  const style = context.style
    ? [`The target video is in this style: ${context.style}.`]
    : [];
  return [
    `subject_definitions:\n${subjectDefinitions(context, labels).join("\n")}`,
    `summary:\n${summary(context, labels)}`,
    `retention_analysis:\n${retentionAnalysis(context, labels).join("\n")}`,
    `detailed_description:\n${[...style, ...shots].join("\n")}`,
    `overall_soundscape:\n${soundscape(context)}`,
    `non_diegetic_music:\n${backgroundMusic(context)}`,
  ].join("\n\n");
}
