import { renderMentions } from "../characterMentions";
import type { SegmentContext } from "../segmentContext";
import {
  asSentence,
  cameraMotion,
  inSentence,
  shotPhrase,
  spokenText,
  timestamp,
  tonePhrase,
  voicePhrase,
} from "./phrases";
import { type PlannedShot, planShots } from "./shotPlan";

type Character = SegmentContext["characters"][number];
type DialogueLine = SegmentContext["dialogueLines"][number];
type Sound = SegmentContext["sounds"][number];

/** How a prompt format names Characters: by name, or by reference label. */
export interface CharacterNaming {
  /** Full name used where a Character first appears. */
  introduce(character: Character): string;
  /** Short name used before a speaker ID and in later mentions. */
  refer(name: string): string;
}

/** Gives each speaker an H3 speaker ID (S1, S2, …) in the order they first speak. */
class SpeakerIds {
  private readonly ids = new Map<string, string>();

  /** The speaker's ID, and whether this is its first vocal event. */
  idOf(name: string): { id: string; isFirst: boolean } {
    const known = this.ids.get(name);
    if (known) {
      return { id: known, isFirst: false };
    }
    const id = `S${this.ids.size + 1}`;
    this.ids.set(name, id);
    return { id, isFirst: true };
  }
}

interface ShotWriting {
  context: SegmentContext;
  naming: CharacterNaming;
  speakers: SpeakerIds;
}

function introduceCharacter(naming: CharacterNaming, character: Character) {
  const appearance = inSentence(character.appearance);
  const who = naming.introduce(character);
  return appearance
    ? `${who}, ${appearance}, is in the scene.`
    : `${who} is in the scene.`;
}

function describeLine(
  { context, naming, speakers }: ShotWriting,
  line: DialogueLine,
): string {
  const speaker = naming.refer(line.speaker);
  const { id, isFirst } = speakers.idOf(line.speaker);
  const voice = context.characters.find(
    (character) => character.name === line.speaker,
  )?.voice;
  const voiced =
    isFirst && voice?.trim() ? `, with ${voicePhrase(voice)},` : "";
  const tone =
    line.tone.trim() && line.tone !== "neutral"
      ? ` in ${tonePhrase(line.tone)}`
      : "";
  const words = `<d>[${line.language}] ${spokenText(line.text)}</d>`;
  if (line.voiceover) {
    return `${speaker} (${id})${voiced} says in an off-screen voiceover${tone}: ${words} while ${speaker}'s lips remain completely closed.`;
  }
  const addressee = line.addressee ? ` to ${naming.refer(line.addressee)}` : "";
  return `${speaker} (${id})${voiced} says${addressee}${tone}: ${words}`;
}

/** A line still spoken at the cut: H3 must keep the voice running into the next shot. */
function describeLineInShot(
  writing: ShotWriting,
  shot: PlannedShot,
  line: DialogueLine,
): string {
  const crossesCut = line.toSec > shot.endSec;
  return crossesCut
    ? `${describeLine(writing, line)} The line continues seamlessly across the cut.`
    : describeLine(writing, line);
}

function describeCarriedLine(
  { naming, speakers }: ShotWriting,
  line: DialogueLine,
): string {
  const { id } = speakers.idOf(line.speaker);
  return `The voice of ${naming.refer(line.speaker)} (${id}) carries over from the previous shot.`;
}

function describeSoundEvent(sound: Sound): string {
  const heard = inSentence(sound.description);
  return heard ? `A sound is heard: ${heard}.` : "";
}

function describeMotions(shot: PlannedShot): string[] {
  return shot.cameraMoves.map(
    (move, index) =>
      `${index === 0 ? "The camera" : "Then the camera"} ${cameraMotion(move)}.`,
  );
}

/** Who a cut shows: the first Character speaking on screen in the new shot, if any. */
function cutSubject(naming: CharacterNaming, shot: PlannedShot): string {
  const speaker = shot.dialogueLines.find((line) => !line.voiceover)?.speaker;
  return speaker ? ` of ${naming.refer(speaker)}` : "";
}

function cutHeading(naming: CharacterNaming, shot: PlannedShot): string {
  const framing = shotPhrase(shot.shotType);
  const target = framing
    ? `${framing}${cutSubject(naming, shot)}`
    : "a new angle";
  return `[Shot ${shot.number}] At ${timestamp(shot.startSec)}, the camera cuts to ${target}.`;
}

/** [Shot 1] establishes the look and the cast before the Scene's action starts. */
function shotOneOpening(writing: ShotWriting, opening: string): string[] {
  const { context, naming } = writing;
  return [
    `[Shot 1] ${opening}`,
    ...context.characters.map((character) =>
      introduceCharacter(naming, character),
    ),
    sceneAction(context, naming),
  ];
}

function describeShot(
  writing: ShotWriting,
  shot: PlannedShot,
  opening: string,
): string {
  const heading =
    shot.number === 1
      ? shotOneOpening(writing, opening)
      : [cutHeading(writing.naming, shot)];
  return [
    ...heading,
    ...shot.carriedLines.map((line) => describeCarriedLine(writing, line)),
    ...describeMotions(shot),
    ...shot.soundEvents.map(describeSoundEvent),
    ...shot.dialogueLines.map((line) =>
      describeLineInShot(writing, shot, line),
    ),
  ]
    .filter(Boolean)
    .join(" ");
}

export interface ShotsRequest {
  context: SegmentContext;
  naming: CharacterNaming;
  /** Text right after "[Shot 1]": style, framing and keyframe anchor. */
  opening: string;
}

/** The shots of a Segment in H3 form, one string per shot. */
export function describeShots({
  context,
  naming,
  opening,
}: ShotsRequest): string[] {
  const writing: ShotWriting = { context, naming, speakers: new SpeakerIds() };
  const shots = planShots(context).map((shot) =>
    describeShot(writing, shot, opening),
  );
  if (context.dialogueLines.length === 0) {
    shots[shots.length - 1] += " Nobody speaks.";
  }
  return shots;
}

/** The framing of [Shot 1]; the Scene description follows it as sentences of its own. */
export function shotOneFraming(context: SegmentContext): string {
  const framing = shotPhrase(context.cameraMoves[0]?.shotType) ?? "the shot";
  return `${framing} frames the scene.`;
}

/**
 * What happens in the Scene, as the user wrote it, with each Character mention named the way the
 * prompt format names Characters. Only the Scene's first Segment carries it: a later Segment
 * continues from the previous clip, and the same action there would start again.
 */
function sceneAction(
  context: SegmentContext,
  naming: CharacterNaming,
): string {
  return context.scenePart.index === 0
    ? asSentence(
        renderMentions(context.sceneDescription, (name) => naming.refer(name)),
      )
    : "";
}

/**
 * True when a Segment opens a new Scene from the previous Scene's last frame: the look carries on,
 * but the new Scene's action must start, not the old motion continue.
 */
export function opensNextScene(context: SegmentContext): boolean {
  return context.start === "previousSegment" && context.scenePart.index === 0;
}

export function soundscape(context: SegmentContext): string {
  const ambient = context.sounds
    .filter((sound) => sound.kind === "ambient")
    .map((sound) => asSentence(sound.description))
    .filter(Boolean);
  return ambient.length > 0
    ? ambient.join(" ")
    : "Quiet natural ambience of the setting continues throughout.";
}

export function backgroundMusic(context: SegmentContext): string {
  const music = context.sounds
    .filter((sound) => sound.kind === "music")
    .map((sound) => asSentence(sound.description))
    .filter(Boolean);
  return music.length > 0 ? music.join(" ") : "N/A";
}
