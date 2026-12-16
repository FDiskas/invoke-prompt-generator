import { renderMentions } from "../characterMentions";
import type { SegmentContext } from "../segmentContext";
import {
  asSentence,
  cameraMotion,
  inSentence,
  shotPhrase,
  timestamp,
  tonePhrase,
  voicePhrase,
} from "./phrases";
import { type PlannedShot, planShots } from "./shotPlan";

/** Events this close to the start of their clip or shot need no "At MM:SS" time. */
const UNTIMED_START_SEC = 0.5;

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
  const character = context.characters.find(
    (candidate) => candidate.name === line.speaker,
  );
  const voice = character?.voice;
  const voiced =
    isFirst && voice?.trim() ? `, with ${voicePhrase(voice)},` : "";
  const tone =
    line.tone.trim() && line.tone !== "neutral"
      ? ` in ${tonePhrase(line.tone)}`
      : "";
  const words = `<d>[${line.language}] ${line.text.trim()}</d>`;
  const at = line.fromSec > UNTIMED_START_SEC ? `At ${timestamp(line.fromSec)}, ` : "";
  if (line.voiceover) {
    const closedLips = character?.offScreen
      ? "everyone on screen keeps their lips completely closed"
      : `${speaker}'s lips remain completely closed`;
    return `${at}${speaker} (${id})${voiced} says in an off-screen voiceover${tone}: ${words} while ${closedLips}.`;
  }
  const addressee = line.addressee ? ` to ${naming.refer(line.addressee)}` : "";
  return `${at}${speaker} (${id})${voiced} says${addressee}${tone}: ${words}`;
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
  if (!heard) {
    return "";
  }
  const at = sound.fromSec > UNTIMED_START_SEC ? `At ${timestamp(sound.fromSec)}, ` : "";
  return `${at}a sound is heard: ${heard}.`.replace(/^a/, "A");
}

/** A sentence about something that starts at a moment of the clip. */
interface TimedSentence {
  fromSec: number;
  text: string;
}

function describeMotions(shot: PlannedShot): TimedSentence[] {
  return shot.cameraMoves.map((move, index) => {
    const motion = cameraMotion(move);
    if (move.fromSec > shot.startSec + UNTIMED_START_SEC) {
      const text = `At ${timestamp(move.fromSec)}, the camera ${motion}.`;
      return { fromSec: move.fromSec, text };
    }
    const subject = index === 0 ? "The camera" : "Then the camera";
    return { fromSec: move.fromSec, text: `${subject} ${motion}.` };
  });
}

/**
 * Camera moves, short sounds and lines of a shot in time order, as H3 reads them along the timeline.
 * The sort is stable, so at the same moment the camera comes first, then the sound, then the line.
 */
function timedEvents(writing: ShotWriting, shot: PlannedShot): string[] {
  const sounds = shot.soundEvents.map((sound) => ({
    fromSec: sound.fromSec,
    text: describeSoundEvent(sound),
  }));
  const lines = shot.dialogueLines.map((line) => ({
    fromSec: line.fromSec,
    text: describeLineInShot(writing, shot, line),
  }));
  return [...describeMotions(shot), ...sounds, ...lines]
    .sort((first, second) => first.fromSec - second.fromSec)
    .map((event) => event.text);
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
    ...context.characters
      .filter((character) => !character.offScreen)
      .map((character) => introduceCharacter(naming, character)),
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
    ...timedEvents(writing, shot),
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
 * The part of the Scene action this Segment must show. A Scene description is
 * written for the whole Scene, so its sentences are spread over the Scene
 * duration (weighted by length) and each Segment carries only the sentences
 * that fall in its own time window, framed by where the action stands:
 * earlier beats are done and must not repeat, later beats have not happened
 * yet and must not be completed early. Without this, the first Segment tries
 * to finish the whole Scene and later Segments have no action at all.
 */
function sceneAction(context: SegmentContext, naming: CharacterNaming): string {
  const description = renderMentions(context.sceneDescription, (name) =>
    naming.refer(name),
  ).trim();
  if (!description) {
    return "";
  }
  if (context.scenePart.count <= 1) {
    return asSentence(description);
  }
  const sentences = splitSentences(description);
  const slice = sentencesInWindow(context, sentences)
    .map((sentence) => asSentence(sentence))
    .join(" ");
  const { index, count } = context.scenePart;
  if (index === 0) {
    return `This clip shows the opening part of the scene action: ${slice} The action is still unfinished when the clip ends; do not complete later beats yet.`;
  }
  if (index === count - 1) {
    return `This clip shows the final part of the scene action, continuing directly from the previous clip: ${slice} Earlier beats are already done and must not repeat; bring the action to its end.`;
  }
  return `This clip shows the middle part of the scene action, continuing directly from the previous clip: ${slice} Earlier beats are already done and must not repeat, and later beats have not happened yet.`;
}

/** Sentences of a Scene description, keeping their ending punctuation. */
function splitSentences(text: string): string[] {
  const parts = text.match(/[^.!?…]+[.!?…]+["»”']?|[^.!?…]+$/g) ?? [text];
  return parts.map((part) => part.trim()).filter(Boolean);
}

/**
 * Sentences whose share of the Scene duration overlaps this Segment's window.
 * A sentence's share is proportional to its word count, so a long beat gets
 * more screen time than a short one.
 */
function sentencesInWindow(
  context: SegmentContext,
  sentences: readonly string[],
): string[] {
  const weights = sentences.map(
    (sentence) => sentence.split(/\s+/).filter(Boolean).length,
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = 0;
  const picked: string[] = [];
  sentences.forEach((sentence, index) => {
    const start = (cursor / total) * context.sceneDurationSec;
    cursor += weights[index] ?? 0;
    const end = (cursor / total) * context.sceneDurationSec;
    if (end > context.sceneStartSec && start < context.sceneEndSec) {
      picked.push(sentence);
    }
  });
  return picked.length > 0 ? picked : [...sentences];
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
  if (ambient.length === 0) {
    return "Quiet natural ambience of the setting continues throughout.";
  }
  const continuing = context.scenePart.index > 0;
  return continuing
    ? `The same ambience continues from the previous clip without a break or restart: ${ambient.join(" ")}`
    : ambient.join(" ");
}

export function backgroundMusic(context: SegmentContext): string {
  const music = context.sounds
    .filter((sound) => sound.kind === "music")
    .map((sound) => asSentence(sound.description))
    .filter(Boolean);
  if (music.length === 0) {
    return "N/A";
  }
  // Music that already plays at the clip start in a later Segment is the same
  // track continuing; naming it plainly makes H3 restart it at every join.
  const continuing =
    context.hasPreviousClip &&
    context.sounds.some(
      (sound) => sound.kind === "music" && sound.fromSec <= 0.5,
    );
  return continuing
    ? `The same music continues from the previous clip, mid-phrase and without restarting: ${music.join(" ")}`
    : music.join(" ");
}
