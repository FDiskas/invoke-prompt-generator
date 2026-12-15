import type { SegmentContext } from "../segmentContext";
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
import { capitalized, inSentence } from "./phrases";
import { planShots } from "./shotPlan";

type Character = SegmentContext["characters"][number];

/**
 * How the previous clip is used: continued within a Scene, continued into the next Scene's action,
 * or only kept for continuity when the Scene starts from its own image.
 */
type VideoRole = "continuation" | "nextScene" | "continuity";

/** The Ref2VA text for each use of the previous clip and of its sound. */
const VIDEO_TEXT: Record<
  VideoRole,
  { definition: string; retention: string; audioRetention: string }
> = {
  continuation: {
    definition:
      "<Video 1> is the end of the previous clip; the target video continues from it.",
    retention:
      "<Video 1> (continuation source): fully_preserved - the action, positions, lighting and ambience continue from its last frame.",
    audioRetention:
      "<Audio 1>: reference - the ambience and music continue with the same sound, without copying the signal.",
  },
  nextScene: {
    definition:
      "<Video 1> is the end of the previous scene; the target video starts the next scene from its last frame.",
    retention:
      "<Video 1> (previous scene): fully_preserved - the characters' look, clothing and the lighting continue from its last frame; the action is new.",
    audioRetention:
      "<Audio 1>: reference - the ambience and music continue with the same sound, without copying the signal.",
  },
  continuity: {
    definition:
      "<Video 1> is the end of the previous clip, used only to keep the characters and lighting consistent.",
    retention:
      "<Video 1> (continuity reference): weak_reference - only the characters' look and the lighting are kept.",
    audioRetention:
      "<Audio 1>: weak_reference - only the general ambience is kept.",
  },
};

/** The workflow's video reference conditions on video and sound, so Invoke also labels the clip's sound. */
const AUDIO_DEFINITION =
  "<Audio 1> is the synchronized audio track of <Video 1>.";

function videoRole(context: SegmentContext): VideoRole | undefined {
  if (!context.hasPreviousClip) {
    return undefined;
  }
  if (context.start !== "previousSegment") {
    return "continuity";
  }
  return opensNextScene(context) ? "nextScene" : "continuation";
}

/**
 * Ref2VA labels in the order the workflow passes the references: the Scene start image is
 * <Picture 1>, then each Character image; the previous clip's tail is <Video 1> and its sound <Audio 1>.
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
  return { firstFrame, subjects, video: videoRole(context) };
}

export function hasReferences(labels: ReferenceLabels): boolean {
  return Boolean(labels.firstFrame || labels.video || labels.subjects.length);
}

function subjectDefinitions(labels: ReferenceLabels): string[] {
  return [
    ...labels.subjects.map(({ character, subject, picture }) => {
      const appearance = inSentence(character.appearance);
      return `${subject} is ${character.name} in ${picture}${appearance ? `, ${appearance}` : ""}.`;
    }),
    ...(labels.firstFrame
      ? [`${labels.firstFrame} is the first frame of [Shot 1].`]
      : []),
    ...(labels.video
      ? [VIDEO_TEXT[labels.video].definition, AUDIO_DEFINITION]
      : []),
  ];
}

function continuesVideo(labels: ReferenceLabels): boolean {
  return labels.video === "continuation" || labels.video === "nextScene";
}

function taskTypes(labels: ReferenceLabels): string {
  return [
    ...(continuesVideo(labels) ? ["video continuation"] : []),
    ...(labels.firstFrame ? ["keyframe completion"] : []),
    ...(labels.subjects.length > 0 || labels.video === "continuity"
      ? ["reference generation"]
      : []),
    ...(labels.video ? ["audio reference"] : []),
  ].join(" + ");
}

function summary(labels: ReferenceLabels): string {
  const opening =
    labels.video === "continuation"
      ? "The target video continues the action of <Video 1>"
      : labels.video === "nextScene"
        ? "The target video starts the next scene from the end of <Video 1>"
        : labels.firstFrame
          ? `The target video begins from ${labels.firstFrame}`
          : "The target video shows the scene";
  const subjects = labels.subjects.map(({ subject }) => subject);
  const cast =
    subjects.length === 0
      ? ""
      : ` ${subjects.join(", ")} ${subjects.length === 1 ? "appears" : "appear"} in it.`;
  return `[${taskTypes(labels)}] ${opening}.${cast}`;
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
        `${subject} (appears in ${shots}): fully_preserved - ${character.name}'s identity, face, hair, body build, height and clothing are retained.`,
    ),
    ...(labels.firstFrame
      ? [
          `${labels.firstFrame} ([Shot 1] first frame): fully_preserved - the composition, subjects and lighting of the first frame are retained.`,
        ]
      : []),
    ...(labels.video
      ? [
          VIDEO_TEXT[labels.video].retention,
          VIDEO_TEXT[labels.video].audioRetention,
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
  if (labels.video === "nextScene") {
    return " The shot begins from the last frame of <Video 1>, keeping the characters' look and the lighting; from there the action of this scene begins.";
  }
  return labels.firstFrame ? ` The shot begins from ${labels.firstFrame}.` : "";
}

/** H3 full-reference (Ref2VA) prompt in its six sections. */
export function buildReferencePrompt(
  context: SegmentContext,
  labels: ReferenceLabels,
): string {
  const opening = shotOneOpening(
    capitalized(shotOneFraming(context)),
    keyframeAnchor(labels),
    sceneAction(context, naming(labels)),
  );
  const shots = describeShots({ context, naming: naming(labels), opening });
  const style = context.style
    ? [`The target video is in this style: ${context.style}.`]
    : [];
  return [
    `subject_definitions:\n${subjectDefinitions(labels).join("\n")}`,
    `summary:\n${summary(labels)}`,
    `retention_analysis:\n${retentionAnalysis(context, labels).join("\n")}`,
    `detailed_description:\n${[...style, ...shots].join("\n")}`,
    `overall_soundscape:\n${soundscape(context)}`,
    `non_diegetic_music:\n${backgroundMusic(context)}`,
  ].join("\n\n");
}
