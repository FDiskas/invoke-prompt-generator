import type { SegmentContext } from "./segmentContext";

function span(fromSec: number, toSec: number): string {
  return `[${fromSec.toFixed(1)}s-${toSec.toFixed(1)}s]`;
}

function describeStart(start: SegmentContext["start"]): string {
  switch (start) {
    case "previousSegment":
      return "Continues seamlessly from the previous shot: same lighting, same positions, same motion.";
    case "sceneImage":
      return "Opens on the given first frame.";
    case "text":
      return "";
  }
}

function describeCharacters(context: SegmentContext): string {
  return context.characters
    .map((character) => {
      const voice = character.voice ? ` Voice: ${character.voice}.` : "";
      return `${character.name}: ${character.appearance}.${voice}`;
    })
    .join(" ");
}

function describeCamera(context: SegmentContext): string {
  return context.cameraMoves
    .map(
      (move) =>
        `${span(move.fromSec, move.toSec)} ${move.shotType} shot, camera ${move.movement}.`,
    )
    .join(" ");
}

function describeDialogue(context: SegmentContext): string {
  return context.dialogueLines
    .map((line) => {
      const addressee = line.addressee ? ` to ${line.addressee}` : "";
      return `${span(line.fromSec, line.toSec)} ${line.speaker} says${addressee} in ${line.language}, ${line.tone} tone: "${line.text}"`;
    })
    .join(" ");
}

function describeSounds(context: SegmentContext): string {
  return context.sounds
    .map(
      (sound) =>
        `${span(sound.fromSec, sound.toSec)} sound: ${sound.description}.`,
    )
    .join(" ");
}

/** Builds a Segment Prompt from the Timeline alone, without a Prompt Assistant. */
export function buildTemplatePrompt(context: SegmentContext): string {
  return [
    describeStart(context.start),
    context.sceneDescription,
    describeCharacters(context),
    describeCamera(context),
    describeDialogue(context),
    describeSounds(context),
    context.dialogueLines.length === 0 ? "No one speaks." : "",
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n");
}
