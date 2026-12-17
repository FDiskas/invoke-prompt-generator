import { z } from "zod";
import { mentionedNames, mentionOf, renderMentions } from "./characterMentions";
import { estimateDialogueSeconds } from "./dialogue";
import {
  createCharacter,
  createScene,
  DEFAULT_LANGUAGE,
  newId,
} from "./factories";
import { MIN_SCENE_SECONDS, roundToHundredths } from "./filmEdits";
import {
  CAMERA_AMPLITUDES,
  CAMERA_MOVEMENTS,
  CAMERA_SPEEDS,
  type CameraMove,
  type Character,
  type DialogueLine,
  type Film,
  type FilmMusic,
  SCENE_TRANSITIONS,
  type Scene,
  SHOT_TYPES,
  SOUND_KINDS,
  type Sound,
} from "./schema";
import { MAX_DIALOGUE_SECONDS } from "./timing";
import { MIN_ITEM_SECONDS, type Span } from "./trackPlacement";
import { totalSceneSeconds } from "./validation";

/**
 * An array where each element that does not match `schema` is left out, so one bad item from the
 * AI does not lose the whole list.
 */
function lenientArray<T extends z.ZodType>(schema: T) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((items) =>
      items.flatMap((item) => {
        const parsed = schema.safeParse(item);
        return parsed.success ? [parsed.data as z.output<T>] : [];
      }),
    );
}

/** An unknown or missing choice (also null, which models write for "none") becomes undefined. */
function optionalChoice<T extends readonly [string, ...string[]]>(values: T) {
  return z.enum(values).optional().catch(undefined);
}

const text = z.string().trim();
const requiredText = text.min(1);
const span = { startSec: z.number(), endSec: z.number() };

const draftCharacterSchema = z.object({
  name: requiredText,
  appearance: text.catch(""),
  voice: text.catch(""),
  language: requiredText.catch(DEFAULT_LANGUAGE),
  offScreen: z.boolean().optional().catch(undefined),
});

const draftCameraMoveSchema = z.object({
  ...span,
  shotType: z.enum(SHOT_TYPES).catch("medium"),
  movement: z.enum(CAMERA_MOVEMENTS).catch("static"),
  amplitude: optionalChoice(CAMERA_AMPLITUDES),
  speed: optionalChoice(CAMERA_SPEEDS),
});

const draftDialogueLineSchema = z.object({
  startSec: z.number(),
  endSec: z.number().optional().catch(undefined),
  speaker: requiredText,
  addressee: text.optional().catch(undefined),
  text: requiredText,
  language: requiredText.optional().catch(undefined),
  tone: requiredText.catch("neutral"),
  voiceover: z.boolean().optional().catch(undefined),
});

const draftSoundSchema = z.object({
  ...span,
  description: requiredText,
  kind: optionalChoice(SOUND_KINDS),
});

const draftSceneSchema = z.object({
  title: text.catch(""),
  description: text.catch(""),
  durationSec: z.number().positive(),
  transition: optionalChoice(SCENE_TRANSITIONS),
  characters: lenientArray(requiredText),
  cameraMoves: lenientArray(draftCameraMoveSchema),
  dialogueLines: lenientArray(draftDialogueLineSchema),
  sounds: lenientArray(draftSoundSchema),
});

const draftMusicSchema = z.object({ ...span, description: requiredText });

/**
 * A whole Timeline the Prompt Assistant writes from the user's short idea. Characters are named,
 * not given ids: `applyFilmDraft` turns the names into the Film's Characters.
 */
export const filmDraftSchema = z.object({
  style: text.optional().catch(undefined),
  characters: lenientArray(draftCharacterSchema),
  scenes: lenientArray(draftSceneSchema).refine((scenes) => scenes.length > 0),
  music: lenientArray(draftMusicSchema),
});

export type FilmDraft = z.output<typeof filmDraftSchema>;
type DraftCharacter = FilmDraft["characters"][number];
type DraftScene = FilmDraft["scenes"][number];
type DraftDialogueLine = DraftScene["dialogueLines"][number];

/** Finds a Character by name, ignoring case and spaces around it. */
type CharacterLookup = (name: string | undefined) => Character | undefined;

function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

function characterLookup(characters: readonly Character[]): CharacterLookup {
  const byName = new Map(
    characters.map((character) => [nameKey(character.name), character]),
  );
  return (name) => (name === undefined ? undefined : byName.get(nameKey(name)));
}

function characterOf(draft: DraftCharacter): Character {
  return {
    ...createCharacter(draft.name),
    appearance: draft.appearance,
    voice: draft.voice,
    language: draft.language,
    ...(draft.offScreen && { offScreen: true }),
  };
}

/** The Film's Characters plus each drafted one whose name is new; a known name keeps the user's Character. */
function mergeCharacters(
  existing: readonly Character[],
  drafted: readonly DraftCharacter[],
): Character[] {
  const characters = [...existing];
  for (const draft of drafted) {
    if (!characterLookup(characters)(draft.name)) {
      characters.push(characterOf(draft));
    }
  }
  return characters;
}

/** The span inside 0…`endSec`, rounded; undefined when less than the shortest item would stay. */
function clipSpan<T extends Span>(item: T, endSec: number): T | undefined {
  const startSec = roundToHundredths(Math.max(item.startSec, 0));
  const end = roundToHundredths(Math.min(item.endSec, endSec));
  return end - startSec >= MIN_ITEM_SECONDS
    ? { ...item, startSec, endSec: end }
    : undefined;
}

function clipAll<T extends Span>(items: readonly T[], endSec: number): T[] {
  return items.flatMap((item) => clipSpan(item, endSec) ?? []);
}

/** Items of a one-at-a-time track in time order: each starts after the one before it ends. */
function withoutOverlaps<T extends Span>(items: readonly T[]): T[] {
  const kept: T[] = [];
  for (const item of [...items].sort((a, b) => a.startSec - b.startSec)) {
    const startSec = Math.max(item.startSec, kept.at(-1)?.endSec ?? 0);
    if (item.endSec - startSec >= MIN_ITEM_SECONDS) {
      kept.push({ ...item, startSec });
    }
  }
  return kept;
}

function dialogueEndSec(draft: DraftDialogueLine): number {
  const spokenEnd =
    draft.endSec !== undefined && draft.endSec > draft.startSec
      ? draft.endSec
      : draft.startSec + estimateDialogueSeconds(draft.text);
  return Math.min(spokenEnd, draft.startSec + MAX_DIALOGUE_SECONDS);
}

/** A drafted line, or undefined when its speaker is not a Character of the Film. */
function dialogueLineOf(
  draft: DraftDialogueLine,
  findCharacter: CharacterLookup,
): DialogueLine | undefined {
  const speaker = findCharacter(draft.speaker);
  if (!speaker) {
    return undefined;
  }
  const addressee = findCharacter(draft.addressee);
  return {
    id: newId(),
    startSec: draft.startSec,
    endSec: dialogueEndSec(draft),
    speakerId: speaker.id,
    ...(addressee && addressee !== speaker && { addresseeId: addressee.id }),
    text: draft.text,
    language: draft.language ?? speaker.language,
    tone: draft.tone,
    ...(draft.voiceover && { voiceover: true }),
  };
}

function cameraMovesOf(draft: DraftScene, durationSec: number): CameraMove[] {
  const moves = draft.cameraMoves.map(({ amplitude, speed, ...move }) => ({
    id: newId(),
    ...move,
    ...(amplitude && { amplitude }),
    ...(speed && { speed }),
  }));
  return withoutOverlaps(clipAll(moves, durationSec));
}

function soundsOf(draft: DraftScene, durationSec: number): Sound[] {
  const sounds = draft.sounds.map(({ kind, ...sound }) => ({
    id: newId(),
    ...sound,
    ...(kind === "music" && { kind }),
  }));
  return clipAll(sounds, durationSec);
}

function dialogueLinesOf(
  draft: DraftScene,
  durationSec: number,
  findCharacter: CharacterLookup,
): DialogueLine[] {
  const lines = draft.dialogueLines.flatMap(
    (line) => dialogueLineOf(line, findCharacter) ?? [],
  );
  return withoutOverlaps(clipAll(lines, durationSec));
}

/** Mentions written with the Character's own name, so that a case slip still finds the Character. */
function withCharacterNames(
  description: string,
  findCharacter: CharacterLookup,
): string {
  return renderMentions(description, (name) =>
    mentionOf(findCharacter(name)?.name ?? name),
  );
}

/** Every Character the Scene names, mentions or lets speak, each once. */
function sceneCharacterIds(
  draft: DraftScene,
  lines: readonly DialogueLine[],
  findCharacter: CharacterLookup,
): string[] {
  const named = [...draft.characters, ...mentionedNames(draft.description)]
    .map(findCharacter)
    .flatMap((character) => character?.id ?? []);
  const speaking = lines.flatMap((line) => [
    line.speakerId,
    ...(line.addresseeId ? [line.addresseeId] : []),
  ]);
  return [...new Set([...named, ...speaking])];
}

function sceneOf(
  draft: DraftScene,
  index: number,
  findCharacter: CharacterLookup,
): Scene {
  const durationSec = Math.max(
    MIN_SCENE_SECONDS,
    roundToHundredths(draft.durationSec),
  );
  const dialogueLines = dialogueLinesOf(draft, durationSec, findCharacter);
  const isFirstScene = index === 0;
  return {
    ...createScene(draft.title || `Scene ${index + 1}`, durationSec),
    description: withCharacterNames(draft.description, findCharacter),
    ...(draft.transition &&
      !isFirstScene && { transition: { kind: draft.transition } }),
    characterIds: sceneCharacterIds(draft, dialogueLines, findCharacter),
    dialogueLines,
    sounds: soundsOf(draft, durationSec),
    cameraMoves: cameraMovesOf(draft, durationSec),
  };
}

function musicOf(
  drafted: FilmDraft["music"],
  filmSeconds: number,
): FilmMusic[] {
  return clipAll(
    drafted.map((music) => ({ id: newId(), ...music })),
    filmSeconds,
  );
}

/**
 * The Film with the draft in place of its Timeline: new Scenes with their items, new Film music and
 * no saved Segment Prompts. Film settings stay. The user's Characters stay as they are; a drafted
 * Character with a new name is added. The draft's Style is used only when the Film has none.
 */
export function applyFilmDraft(film: Film, draft: FilmDraft): Film {
  const characters = mergeCharacters(film.characters, draft.characters);
  const findCharacter = characterLookup(characters);
  const scenes = draft.scenes.map((scene, index) =>
    sceneOf(scene, index, findCharacter),
  );
  const style = film.style?.trim() ? film.style : draft.style || film.style;
  const drafted: Film = {
    ...film,
    ...(style !== undefined && { style }),
    characters,
    scenes,
    segmentPrompts: [],
  };
  return {
    ...drafted,
    music: musicOf(draft.music, totalSceneSeconds(drafted)),
  };
}

/** True when applying a draft would replace something the user made on the Timeline. */
export function hasTimelineContent(film: Film): boolean {
  return film.scenes.length > 0 || (film.music?.length ?? 0) > 0;
}
