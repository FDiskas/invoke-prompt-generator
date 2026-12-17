import { z } from "zod";
import { type FilmDraft, filmDraftSchema } from "@/domain/filmDraft";
import { buildTemplatePrompt } from "@/domain/promptTemplate";
import {
  CAMERA_AMPLITUDES,
  CAMERA_MOVEMENTS,
  CAMERA_SPEEDS,
  type Film,
  SCENE_TRANSITIONS,
  SHOT_TYPES,
} from "@/domain/schema";
import type { SegmentContext } from "@/domain/segmentContext";
import { MAX_DIALOGUE_SECONDS } from "@/domain/timing";
import baseModesGuide from "../../.agents/skills/h3-prompt-writing/references/base-en.txt";
import referenceModeGuide from "../../.agents/skills/h3-prompt-writing/references/ref-en.txt";
import type { AppSettings } from "@/storage/database";
import {
  type ContentMode,
  GeminiClient,
  type LanguageModelClient,
  OpenAiClient,
} from "./providers";

export type DescriptionKind =
  "character appearance" | "scene" | "sound" | "music" | "voice";

/** How the Assistant treats mature content; "nsfw" is the user's Settings choice for adult films. */
const MATURE_CONTENT_RULE: Record<ContentMode, string> = {
  safe: "Scenes with conflict, danger or other mature themes are normal in films: describe them in a non-graphic, cinematic way, as a screenplay would.",
  nsfw: "This film is for adults only, and the user turned on NSFW content in Settings. Sex, nudity, graphic violence and strong language are allowed. Keep every explicit act, body part and word the user wrote, in the same explicit words: never soften, censor, replace with a euphemism, imply or leave out any of it, and describe these actions as concretely as any other action. Every character is an adult.",
};

function taskScope(contentMode: ContentMode): string {
  return `You work inside a film editor. The user writes their own film; you only rewrite text. You never see the reference images. Your answer is plain text only: never make, attach or ask for an image, video or audio, and never call a tool.
${MATURE_CONTENT_RULE[contentMode]}`;
}

const ANSWER_CONTRACT = `The app sends your answer straight to the video model, so it must contain only the requested text: no refusal, apology, warning or note to the user.`;

/** H3 reads concrete facts, not impressions: these words give it nothing to show or play. */
const NO_VAGUE_WORDS = `Never use vague quality or mood words such as beautiful, stunning, epic, amazing, high quality, 4k, tense or emotional: name what is seen or heard instead.`;

/** What the H3 guide asks of each kind of description. */
const EXPAND_RULES: Record<DescriptionKind, string> = {
  "character appearance":
    "State only what can be seen: age, gender, face, hair, height, body build and clothing with its colors and materials. No personality, past or story.",
  scene:
    "Describe what can be seen and heard: the setting, the lighting, the subjects and their actions in time order. Write any visible sign, label or screen text in double quotation marks, word for word and untranslated.",
  sound:
    "Name each sound source and the sound it makes (rain on a window, footsteps on gravel), with its loudness and rhythm. No music and no spoken words.",
  music:
    "This is background music only the audience hears. Describe its instruments, tempo (BPM when the user gives it), rhythm and changes in volume. Never say what mood it has or what feeling it creates. No sounds of the scene and no lyrics unless the user gave them.",
  voice:
    "Describe only how the voice sounds: age, gender, pitch, timbre, speaking rate and accent. No words that the character says.",
};

function expandSystemPrompt(
  kind: DescriptionKind,
  contentMode: ContentMode,
): string {
  return `You help write prompts for MiniMax H3, a model that generates video with sound.
${taskScope(contentMode)}
Rewrite the user's text as a concrete English description for a video model.
Translate it to English if needed. Keep every fact the user gave. Do not add story events or new characters.
${EXPAND_RULES[kind]}
${NO_VAGUE_WORDS}
Text like @[Name] mentions a character: keep every such mention exactly as written, brackets included.
Answer with the description only, at most 80 words, no quotes around it, no lists.
${ANSWER_CONTRACT} If you will not rewrite the text, answer with the user's text unchanged.`;
}

function segmentsRole(contentMode: ContentMode): string {
  return `You write prompts for MiniMax H3, a model that generates one video clip with synchronized sound per prompt. The clips are joined into one continuous film.
${taskScope(contentMode)}
The H3 guides below are reference material. Your task and its rules follow them, and they win where the guides differ.`;
}

const SEGMENTS_TASK_RULES = `=== Your task ===
You get a JSON list of segments. Each segment has its timeline content ("context") and a draft prompt ("draft") in the correct H3 format. Extend each draft: keep its text and add detail to it. Never write a new text in its place.

1. The user's words stay. Keep word for word:
- The scene description sentences the draft carries for this segment, in their order. The draft already holds only this segment's share of context.sceneDescription; never pull in sentences from other parts of the scene. Translate a sentence that is not in English faithfully, with all its meaning. Never paraphrase, summarize, shorten, merge or replace these sentences: put your detail in new sentences before, between and after them. Name each @[Name] mention as the draft names that character (the name, or its <Subject N> label).
- Each character's appearance text (context.characters), in every segment where the character appears, in the same words every time: face, hair, age, body build, height and clothing. Characters keep their identity only through this text.
- A character with offScreen true is a voice only, such as a narrator: never show or describe it in the picture, keep each of its lines an off-screen voiceover, and keep the sentence that everyone on screen keeps their lips completely closed.
- The style: at the start of [Shot 1] in a base draft, or as the first sentence of detailed_description in a full-reference draft.
- The format: a base draft's instruction line (when it has one) and its fields integrated_multimodal_description, overall_soundscape and non_diegetic_music; a full-reference draft's six sections and its reference labels, with no new labels; every [Shot N] and its cut time, every speaker ID, every <d>[Language] ...</d> block with its words and punctuation exactly as given, and every sentence saying that a speaker's lips remain completely closed or that everyone on screen keeps their lips completely closed.

2. Time.
- Nothing happens, is said or sounds after context.durationSec seconds.
- A scene with several segments (context.scenePart.count > 1): this segment covers context.sceneStartSec to context.sceneEndSec of the scene. Keep the draft's framing of where the action stands (opening, middle or final part, earlier beats done, later beats not yet). Part 0 starts the action and does not complete it; each later part continues from where the previous part ended and repeats no earlier beat.
- Keep every "At MM:SS.mmm" time the draft gives dialogue, sound events and camera moves; added detail must respect those times.
- When the draft says ambience or music continues from the previous clip without restarting, keep that wording: the same track continues mid-phrase at every join.
- The first part of a new scene starts that scene's own action from the previous frame: keep the look, not the previous scene's action.
- When the draft says a line continues across the cut, mark both connecting points with <scenetrans> as the guide says, keeping every word of the line.

3. What you add: concrete composition, setting, lighting, actions in time order, camera motion and synchronized sound, scaled to the clip duration. Keep the same look, lighting, clothing and ambience in every segment, so the joins are invisible. Write everything outside <d> blocks and quoted screen text in English, with the same translation in every segment.
- ${NO_VAGUE_WORDS} The style text stays as the user wrote it.
- Write camera motion as an action in a sentence: type, then amplitude and speed when they matter ("The camera pushes in with small amplitude at slow speed toward ...").
- overall_soundscape: 1 to 4 sentences in one paragraph about the ambience, physical sounds and non-verbal human sounds of the whole clip. Never repeat dialogue there.
- non_diegetic_music: describe the instruments, tempo, rhythm and changes in volume, never a mood or a feeling. Keep N/A when the draft has N/A.
- Visible signs, labels or screen text: in double quotation marks, word for word and untranslated.

4. What you never add: dialogue, characters or plot events that the scene description does not give. If a draft says nobody speaks, nobody speaks. No new [Shot N] and no new cut: the shots follow the user's camera plan, so show a small change of framing by camera motion inside the shot. No music when the draft's non_diegetic_music is N/A.`;

/**
 * The NSFW rule again at the end of the task, where the model follows rules best.
 * Before the long guides only, it does not stop the model from adding "non-explicit framing".
 */
const SEGMENTS_CONTENT_RULE: Record<ContentMode, string[]> = {
  safe: [],
  nsfw: [
    `5. Adult content (NSFW is on). Keep every explicit act, body part and word of the scene description, in the same explicit words, and describe these actions as concretely as any other action. Never add a sentence that softens, hides or limits them: no "non-explicit" framing, no framing kept on the face or upper body to avoid what the scene shows, no "avoids nudity" or "without explicit sexual contact", no "intimate" or "suggestive" in place of the act the user wrote.`,
  ],
};

const SEGMENTS_REPLY = `Reply with JSON: {"prompts":[{"segmentIndex":number,"prompt":string}]} covering every segment given.
${ANSWER_CONTRACT} If you will not rewrite a segment, give its draft unchanged as its prompt.`;

/**
 * System prompt for writing Segment Prompts: the role, the H3 guides the drafts need, then the task.
 * The task comes last so that the guides' full-rewrite examples do not outweigh "keep the user's words".
 */
export function segmentsSystemPrompt(
  contexts: readonly SegmentContext[],
  contentMode: ContentMode,
): string {
  const usesReferences = contexts.some(
    (context) => context.continuityMode === "reference",
  );
  return [
    segmentsRole(contentMode),
    `=== H3 guide: base modes (T2VA, I2VA, FL2VA, L2VA) ===\n${baseModesGuide}`,
    ...(usesReferences
      ? [
          `=== H3 guide: full-reference mode (Ref2VA) ===\n${referenceModeGuide}`,
        ]
      : []),
    SEGMENTS_TASK_RULES,
    ...SEGMENTS_CONTENT_RULE[contentMode],
    SEGMENTS_REPLY,
  ].join("\n\n");
}

const FILM_DRAFT_RULES = `=== Your task ===
The user gives a short idea for a film. Plan the whole film timeline for it, as JSON.

1. Keep every fact of the idea, and add only what a short film needs to show it: the setting, the lighting, what each character does, in time order. No new plot events, characters or dialogue the idea does not need.
2. Length: when lengthSec is given, the scene durations add up to exactly lengthSec. Otherwise choose 6 to 30 seconds that fit the idea. A scene is one place and one continuous action; use a new scene only for a new place or a jump in time.
3. Characters: every character who is seen or speaks. existingCharacters are the user's own: use their exact names and do not list them again. For a new character, appearance follows this rule: ${EXPAND_RULES["character appearance"]} voice follows this rule: ${EXPAND_RULES.voice} language is an ISO 639-1 code. A narrator or any voice with nobody seen speaking is a character with offScreen true and no appearance.
4. Scene description: in English, 2 to 5 sentences, what is seen and heard in time order. Write each character as @[Name], exactly as named. Write any visible sign, label or screen text in double quotation marks, word for word and untranslated.
5. Camera moves cover each scene from 0 to its end, one after another, never overlapping. A new shotType is a cut; a new movement with the same shotType is not. Use at most one move per 3 seconds. shotType is one of: ${SHOT_TYPES.join(", ")}. movement is one of: ${CAMERA_MOVEMENTS.join(", ")}. amplitude is one of: ${CAMERA_AMPLITUDES.join(", ")}. speed is one of: ${CAMERA_SPEEDS.join(", ")}.
6. Dialogue only when the idea asks for speech or a character must speak for the idea to work. Lines never overlap, about 2.5 words per second, at most ${MAX_DIALOGUE_SECONDS} seconds each, and the line ends before its scene ends. Write the words in the language the user asks for; when they name none, in the language the idea is written in. language is an ISO 639-1 code. voiceover true when the speaker is seen but the lips do not move.
7. Sounds of a scene: one ambient sound for the whole scene, and short sounds of the actions at the moment they happen. ${EXPAND_RULES.sound}
8. music is background music on the film's own time (0 to the film length) that only the audience hears. ${EXPAND_RULES.music} Leave music empty when the idea gives no reason for it.
9. transition joins a scene to the previous one: seamless for the same place and continuous time, cut for a new place or time, crossfade or fadeThroughBlack for a slow passing of time.
10. style: the visual look of the whole film in one sentence: the medium (live-action, 3D animation, anime…), the lighting and the colors.
- ${NO_VAGUE_WORDS}
- Every time is in seconds from the start of its scene, except music, which counts from the start of the film.`;

const FILM_DRAFT_REPLY = `Reply with JSON only, in this shape:
{"style":string,"characters":[{"name":string,"appearance":string,"voice":string,"language":string,"offScreen":boolean}],"scenes":[{"title":string,"description":string,"durationSec":number,"transition":"${SCENE_TRANSITIONS.join('"|"')}","characters":[string],"cameraMoves":[{"startSec":number,"endSec":number,"shotType":string,"movement":string,"amplitude":string,"speed":string}],"dialogueLines":[{"startSec":number,"endSec":number,"speaker":string,"addressee":string,"text":string,"language":string,"tone":string,"voiceover":boolean}],"sounds":[{"startSec":number,"endSec":number,"description":string}]}],"music":[{"startSec":number,"endSec":number,"description":string}]}
${ANSWER_CONTRACT}`;

/** System prompt for planning a whole Film from the user's short idea. */
export function filmDraftSystemPrompt(contentMode: ContentMode): string {
  return [
    `You plan short films for MiniMax H3, a model that generates video with synchronized sound. The app turns your plan into a timeline of scenes, characters, camera moves, dialogue, sounds and music, and writes the video prompts from it.
${taskScope(contentMode)}`,
    FILM_DRAFT_RULES,
    FILM_DRAFT_REPLY,
  ].join("\n\n");
}

export interface FilmDraftRequest {
  /** The user's short description of the whole Film. */
  idea: string;
  /** Length the user wants; undefined lets the AI choose. */
  lengthSec?: number;
  film: Film;
}

function filmDraftMessage({ idea, lengthSec, film }: FilmDraftRequest): string {
  return JSON.stringify({
    idea,
    ...(lengthSec !== undefined && { lengthSec }),
    aspectRatio: film.aspectRatio,
    ...(film.style?.trim() && { filmStyle: film.style }),
    existingCharacters: film.characters.map(
      ({ name, appearance, offScreen }) => ({
        name,
        appearance,
        offScreen: Boolean(offScreen),
      }),
    ),
  });
}

const segmentPromptsSchema = z.object({
  prompts: z.array(
    z.object({ segmentIndex: z.number().int(), prompt: z.string().min(1) }),
  ),
});

export interface WrittenSegmentPrompt {
  segmentIndex: number;
  prompt: string;
}

export interface DeclinedSegment {
  segmentIndex: number;
  /** What the AI answered instead of an H3 prompt (a refusal or a note); "" when it left the Segment out. */
  answer: string;
}

export interface SegmentPromptsAnswer {
  written: WrittenSegmentPrompt[];
  /** Segments the AI did not write; they keep their template prompt. */
  declined: DeclinedSegment[];
}

/** Both the base and the Ref2VA format carry this field; text without it is not an H3 prompt. */
const H3_REQUIRED_FIELD = "overall_soundscape";

function isH3Prompt(text: string): boolean {
  return text.includes(H3_REQUIRED_FIELD);
}

export class PromptAssistant {
  constructor(
    private readonly client: LanguageModelClient,
    private readonly model: string,
    private readonly contentMode: ContentMode,
  ) {}

  async expandDescription(
    kind: DescriptionKind,
    text: string,
  ): Promise<string> {
    const answer = await this.client.complete(this.model, {
      system: expandSystemPrompt(kind, this.contentMode),
      user: `Kind of description: ${kind}\nText: ${text}`,
      expectJson: false,
      contentMode: this.contentMode,
    });
    return answer.trim();
  }

  /** Plans a whole Film timeline from the user's idea; `applyFilmDraft` puts it in the Film. */
  async draftFilm(request: FilmDraftRequest): Promise<FilmDraft> {
    const answer = await this.client.complete(this.model, {
      system: filmDraftSystemPrompt(this.contentMode),
      user: filmDraftMessage(request),
      expectJson: true,
      contentMode: this.contentMode,
    });
    return filmDraftSchema.parse(JSON.parse(stripCodeFence(answer)));
  }

  async writeSegmentPrompts(
    filmTitle: string,
    contexts: readonly SegmentContext[],
  ): Promise<SegmentPromptsAnswer> {
    const segments = contexts.map((context) => ({
      segmentIndex: context.segmentIndex,
      context,
      draft: buildTemplatePrompt(context),
    }));
    const answer = await this.client.complete(this.model, {
      system: segmentsSystemPrompt(contexts, this.contentMode),
      user: JSON.stringify({ film: filmTitle, segments }),
      expectJson: true,
      contentMode: this.contentMode,
    });
    const wanted = contexts.map((context) => context.segmentIndex);
    const answered = segmentPromptsSchema
      .parse(JSON.parse(stripCodeFence(answer)))
      .prompts.filter((written) => wanted.includes(written.segmentIndex));
    const written = answered.filter((item) => isH3Prompt(item.prompt));
    const refused = answered
      .filter((item) => !isH3Prompt(item.prompt))
      .map(({ segmentIndex, prompt }) => ({ segmentIndex, answer: prompt }));
    const left = wanted
      .filter((index) => !answered.some((item) => item.segmentIndex === index))
      .map((segmentIndex) => ({ segmentIndex, answer: "" }));
    return { written, declined: [...refused, ...left] };
  }
}

function stripCodeFence(text: string): string {
  return text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
}

export function createLanguageModelClient(
  settings: AppSettings,
): LanguageModelClient | undefined {
  switch (settings.assistantProvider) {
    case "openai":
      return settings.openaiKey
        ? new OpenAiClient(settings.openaiKey)
        : undefined;
    case "gemini":
      return settings.geminiKey
        ? new GeminiClient(settings.geminiKey)
        : undefined;
    case "none":
      return undefined;
  }
}

export function contentModeOf(settings: AppSettings): ContentMode {
  return settings.nsfw ? "nsfw" : "safe";
}

export function selectedModel(settings: AppSettings): string {
  return settings.assistantProvider === "openai"
    ? settings.openaiModel
    : settings.geminiModel;
}

/** The Prompt Assistant the settings describe, or undefined when no key or model is set. */
export function createPromptAssistant(
  settings: AppSettings,
): PromptAssistant | undefined {
  const client = createLanguageModelClient(settings);
  const model = selectedModel(settings);
  return client && model
    ? new PromptAssistant(client, model, contentModeOf(settings))
    : undefined;
}
