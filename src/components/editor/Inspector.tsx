import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CopyIcon,
  DicesIcon,
  ScissorsIcon,
  Trash2Icon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { ErrorAlert } from "@/components/feedback/ErrorAlert";
import { PhraseSuggestions } from "@/components/form/PhraseSuggestions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MUSIC_PHRASES, SOUND_PHRASES } from "@/domain/soundPhrases";
import type { ReactNode } from "react";
import { IconButton } from "@/components/feedback/IconButton";
import {
  ChoiceField,
  choicesOf,
  Field,
  NumberField,
  SwitchField,
  TextAreaField,
  TextField,
} from "@/components/form/fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { randomSeed } from "@/domain/factories";
import {
  renameCharacter,
  setSceneDescription,
  MIN_SCENE_SECONDS,
  moveScene,
  removeCharacter,
  removeCharacterFromScene,
  setDialogueSpeaker,
  setDialogueText,
  type TrackName,
  updateCharacter,
  updateScene,
  updateTrackItem,
} from "@/domain/filmEdits";
import {
  CAMERA_AMPLITUDES,
  CAMERA_MOVEMENTS,
  CAMERA_SPEEDS,
  type CameraMove,
  type Character,
  type ContinuityMode,
  type DialogueLine,
  type Film,
  QUALITY_LEVELS,
  type Scene,
  SHOT_TYPES,
  type Sound,
  type SoundKind,
} from "@/domain/schema";
import { speakerIsVoiceOnly } from "@/domain/segmentContext";
import {
  filmMusicOf,
  moveFilmMusic,
  resizeFilmMusic,
  updateFilmMusic,
} from "@/domain/filmMusic";
import { hasAmplitudeAndSpeed } from "@/domain/h3/phrases";
import type { ItemRef } from "@/domain/itemCopies";
import { chooseModels } from "@/invoke/invokeModels";
import { modelChoiceOf } from "@/services/workflowExport";
import { MAX_DIALOGUE_SECONDS } from "@/domain/timing";
import { totalSceneSeconds } from "@/domain/validation";
import { translate as t, withParams } from "@/i18n/translate";
import { type Selection, useAppStore } from "@/state/appStore";
import { AssistButton, ImagePicker, LoraListEditor } from "./inspectorWidgets";
import { useItemActions, useSceneActions } from "./itemActions";
import { aspectRatioChoices } from "@/components/film/AspectRatioIcon";
import { qualityLabel } from "@/components/film/qualityLabel";
import { StyleField } from "./StyleField";
import { InspectorAdvancedSection, InspectorSection } from "./InspectorSection";
import { SceneDescriptionField } from "./SceneDescriptionField";
import { TransitionField } from "./TransitionField";
import { useGestureEdit } from "./useGestureEdit";

type EditFilm = (change: (film: Film) => Film) => void;

function Panel({
  title,
  children,
  actions,
}: {
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <div className="flex gap-1">{actions}</div>
      </div>
      {children}
    </div>
  );
}

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  return (
    <IconButton label={t.delete} onClick={onDelete}>
      <Trash2Icon />
    </IconButton>
  );
}

/** Duplicate and delete buttons for the selected Timeline item. */
function ItemActions({ item }: { item: ItemRef }) {
  const actions = useItemActions();
  return (
    <>
      <IconButton label={t.duplicate} onClick={() => actions.duplicate(item)}>
        <CopyIcon />
      </IconButton>
      <DeleteButton onDelete={() => actions.remove(item)} />
    </>
  );
}

function FilmInspector({ film, editFilm }: { film: Film; editFilm: EditFilm }) {
  const set = (change: Partial<Film>) =>
    editFilm((current) => ({ ...current, ...change }));
  const qualities = QUALITY_LEVELS.map((quality) => ({
    value: quality,
    label: qualityLabel(quality),
  }));
  const continuityModes: { value: ContinuityMode; label: string }[] = [
    { value: "frameChain", label: t.continuityFrameChain },
    { value: "reference", label: t.continuityReference },
  ];
  const scenesSec = totalSceneSeconds(film);
  const settings = useAppStore((state) => state.settings);
  const invokeModels = useAppStore((state) => state.invokeModels);
  const { turboLora, transformer } = chooseModels(
    invokeModels,
    modelChoiceOf(settings),
    film.continuityMode,
  );
  const modeHint =
    film.continuityMode === "reference"
      ? t.continuityReferenceHint
      : t.continuityFrameChainHint;
  const continuityHint = transformer
    ? `${modeHint} ${withParams(t.continuityTransformerUses, { name: transformer.name })}`
    : modeHint;
  const turboLoraHint = turboLora
    ? withParams(t.turboLoraUses, { name: turboLora.name })
    : t.turboLoraPickInSettings;

  return (
    <Panel
      title={t.filmSettings}
      actions={
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="secondary" tabIndex={0}>
              {withParams(t.filmLength, { seconds: scenesSec.toFixed(1) })}
            </Badge>
          </TooltipTrigger>
          <TooltipContent>{t.filmLengthHint}</TooltipContent>
        </Tooltip>
      }
    >
      <TextField
        label={t.title}
        value={film.title}
        onChange={(title) => set({ title })}
      />
      <InspectorSection title={t.sectionLook}>
        <StyleField
          value={film.style}
          onChange={(style) => set({ style })}
          hint={t.styleFilmHint}
        />
        <ChoiceField
          label={t.aspectRatio}
          value={film.aspectRatio}
          choices={aspectRatioChoices()}
          onChange={(aspectRatio) => set({ aspectRatio })}
        />
        <ChoiceField
          label={t.quality}
          value={film.quality}
          choices={qualities}
          onChange={(quality) => set({ quality })}
        />
      </InspectorSection>
      <InspectorSection title={t.sectionContinuity}>
        <ChoiceField
          label={t.continuityMode}
          value={film.continuityMode}
          choices={continuityModes}
          onChange={(continuityMode) => set({ continuityMode })}
          hint={continuityHint}
        />
        {!transformer && film.continuityMode === "reference" && (
          <ErrorAlert>{t.continuityTransformerMissing}</ErrorAlert>
        )}
      </InspectorSection>
      <InspectorAdvancedSection title={t.sectionAdvanced}>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <NumberField
              label={t.seed}
              value={film.seed}
              step={1}
              onChange={(seed) => set({ seed: Math.round(seed) })}
            />
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => set({ seed: randomSeed() })}
            aria-label={t.seedRandom}
          >
            <DicesIcon />
          </Button>
        </div>
        <SwitchField
          id="turbo-lora"
          label={t.turboLora}
          checked={film.useTurboLora}
          onChange={(useTurboLora) => set({ useTurboLora })}
          hint={film.useTurboLora ? turboLoraHint : undefined}
        />
        <LoraListEditor
          label={t.filmLoras}
          loras={film.loras}
          onChange={(loras) => set({ loras })}
        />
      </InspectorAdvancedSection>
    </Panel>
  );
}

function SceneInspector({
  film,
  scene,
  editFilm,
}: {
  film: Film;
  scene: Scene;
  editFilm: EditFilm;
}) {
  const set = (change: Partial<Scene>) =>
    editFilm((current) => updateScene(current, scene.id, change));
  const characters = film.characters.filter((character) =>
    scene.characterIds.includes(character.id),
  );
  const isFirstScene = film.scenes[0]?.id === scene.id;
  const resize = useGestureEdit();
  const sceneActions = useSceneActions();
  const setDescription = (description: string) =>
    editFilm((current) => setSceneDescription(current, scene.id, description));

  return (
    <Panel
      title={t.scene}
      actions={
        <>
          <IconButton
            label={t.moveLeft}
            onClick={() =>
              editFilm((current) => moveScene(current, scene.id, -1))
            }
          >
            <ArrowLeftIcon />
          </IconButton>
          <IconButton
            label={t.moveRight}
            onClick={() =>
              editFilm((current) => moveScene(current, scene.id, 1))
            }
          >
            <ArrowRightIcon />
          </IconButton>
          <IconButton
            label={t.duplicateScene}
            onClick={() => sceneActions.duplicate(scene.id)}
          >
            <CopyIcon />
          </IconButton>
          <IconButton
            label={t.splitScene}
            onClick={() => sceneActions.split(scene, scene.durationSec / 2)}
          >
            <ScissorsIcon />
          </IconButton>
          <DeleteButton onDelete={() => sceneActions.remove(scene.id)} />
        </>
      }
    >
      <TextField
        label={t.title}
        value={scene.title}
        onChange={(title) => set({ title })}
      />
      <SceneDescriptionField
        value={scene.description}
        onChange={setDescription}
        characters={film.characters}
        action={
          <AssistButton
            kind="scene"
            text={scene.description}
            onResult={setDescription}
          />
        }
      />
      <Field label={t.characters} hint={t.sceneCharactersHint}>
        {characters.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t.sceneNoCharacters}</p>
        ) : (
          <div className="flex flex-wrap gap-1">
            {characters.map((character) => (
              <Badge key={character.id} variant="outline" className="pr-1">
                {character.name}
                <button
                  type="button"
                  className="rounded-full hover:text-destructive"
                  aria-label={withParams(t.removeCharacterFromScene, {
                    name: character.name,
                  })}
                  onClick={() =>
                    editFilm((current) =>
                      removeCharacterFromScene(current, scene.id, character.id),
                    )
                  }
                >
                  <XIcon className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </Field>
      <InspectorSection title={t.sectionLook}>
        <StyleField
          key={scene.id}
          value={scene.style}
          onChange={(style) => set({ style })}
          filmStyle={film.style ?? ""}
          hint={t.styleSceneHint}
        />
        <ImagePicker
          label={t.sceneStartImage}
          imageId={scene.startImageId}
          onChange={(startImageId) => set({ startImageId })}
        />
      </InspectorSection>
      <InspectorSection title={t.sectionTiming}>
        <NumberField
          label={t.sceneDuration}
          value={scene.durationSec}
          onChange={(durationSec) =>
            resize.edit((start) =>
              updateScene(start, scene.id, {
                durationSec: Math.max(MIN_SCENE_SECONDS, durationSec),
              }),
            )
          }
          onCommit={resize.end}
        />
        {!isFirstScene && (
          <TransitionField
            value={scene.transition}
            onChange={(transition) => set({ transition })}
          />
        )}
      </InspectorSection>
    </Panel>
  );
}

function CharacterInspector({
  film,
  characterId,
  editFilm,
}: {
  film: Film;
  characterId: string;
  editFilm: EditFilm;
}) {
  const select = useAppStore((state) => state.select);
  const rename = useGestureEdit();
  const character = film.characters.find(
    (candidate) => candidate.id === characterId,
  );
  if (!character) {
    return null;
  }
  const set = (change: Partial<typeof character>) =>
    editFilm((current) => updateCharacter(current, character.id, change));

  return (
    <Panel
      title={t.character}
      actions={
        <DeleteButton
          onDelete={() => {
            editFilm((current) => removeCharacter(current, character.id));
            select({ kind: "film" });
          }}
        />
      }
    >
      <TextField
        label={t.characterName}
        value={character.name}
        onChange={(name) =>
          rename.edit((start) => renameCharacter(start, character.id, name))
        }
        onCommit={rename.end}
      />
      <SwitchField
        id={`off-screen-${character.id}`}
        label={t.characterOffScreen}
        hint={t.characterOffScreenHint}
        checked={character.offScreen ?? false}
        onChange={(offScreen) => set({ offScreen })}
      />
      {!character.offScreen && (
        <OnScreenCharacterFields film={film} character={character} set={set} />
      )}
      <InspectorSection title={t.sectionVoice}>
        <TextAreaField
          label={t.characterVoice}
          value={character.voice}
          rows={2}
          hint={t.characterVoiceHint}
          onChange={(voice) => set({ voice })}
          action={
            <AssistButton
              kind="voice"
              text={character.voice}
              onResult={(voice) => set({ voice })}
            />
          }
        />
        <TextField
          label={t.language}
          value={character.language}
          placeholder="lt, en, de…"
          onChange={(language) => set({ language })}
        />
      </InspectorSection>
    </Panel>
  );
}

/** What only a Character that the video shows needs: its look, image and LoRAs. */
function OnScreenCharacterFields({
  film,
  character,
  set,
}: {
  film: Film;
  character: Character;
  set: (change: Partial<Character>) => void;
}) {
  return (
    <InspectorSection title={t.sectionLook}>
      <TextAreaField
        label={t.characterAppearance}
        value={character.appearance}
        rows={4}
        hint={t.characterAppearanceHint}
        onChange={(appearance) => set({ appearance })}
        action={
          <AssistButton
            kind="character appearance"
            text={character.appearance}
            onResult={(appearance) => set({ appearance })}
          />
        }
      />
      <ImagePicker
        label={t.characterReferenceImage}
        imageId={character.referenceImageId}
        onChange={(referenceImageId) => set({ referenceImageId })}
      />
      {film.continuityMode === "frameChain" && character.referenceImageId && (
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertDescription>{t.characterImageUnusedHint}</AlertDescription>
        </Alert>
      )}
      <LoraListEditor
        label={t.characterLoras}
        loras={character.loras}
        onChange={(loras) => set({ loras })}
      />
    </InspectorSection>
  );
}

interface TrackItemInspectorProps<T> {
  film: Film;
  sceneId: string;
  item: T;
  editFilm: EditFilm;
}

function TimingFields({
  track,
  sceneId,
  item,
  editFilm,
  children,
}: {
  track: TrackName;
  sceneId: string;
  item: { id: string; startSec: number; endSec: number };
  editFilm: EditFilm;
  /** Shown under the times, such as a warning about the length. */
  children?: ReactNode;
}) {
  return (
    <InspectorSection title={t.sectionTiming}>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label={t.start}
          value={item.startSec}
          onChange={(startSec) =>
            editFilm((current) =>
              updateTrackItem(current, sceneId, track, item.id, { startSec }),
            )
          }
        />
        <NumberField
          label={t.end}
          value={item.endSec}
          onChange={(endSec) =>
            editFilm((current) =>
              updateTrackItem(current, sceneId, track, item.id, { endSec }),
            )
          }
        />
      </div>
      {children}
    </InspectorSection>
  );
}

const NOBODY = "__nobody__";

function DialogueInspector({
  film,
  sceneId,
  item,
  editFilm,
}: TrackItemInspectorProps<DialogueLine>) {
  const set = (change: Partial<DialogueLine>) =>
    editFilm((current) =>
      updateTrackItem(current, sceneId, "dialogueLines", item.id, change),
    );
  const characterChoices = film.characters.map((character) => ({
    value: character.id,
    label: character.name,
  }));
  const tooLong = item.endSec - item.startSec > MAX_DIALOGUE_SECONDS;
  const voiceOnlySpeaker = speakerIsVoiceOnly(film, item);
  const itemActions = useItemActions();

  return (
    <Panel
      title={t.dialogueLine}
      actions={
        <ItemActions
          item={{ track: "dialogueLines", sceneId, itemId: item.id }}
        />
      }
    >
      <TextAreaField
        label={t.dialogueText}
        value={item.text}
        rows={3}
        hint={t.dialogueTextHint}
        onChange={(text) =>
          editFilm((current) => setDialogueText(current, sceneId, item, text))
        }
      />
      <div className="grid grid-cols-2 gap-2">
        <ChoiceField
          label={t.dialogueSpeaker}
          value={item.speakerId}
          choices={characterChoices}
          onChange={(speakerId) =>
            editFilm((current) =>
              setDialogueSpeaker(
                current,
                { sceneId, itemId: item.id },
                speakerId,
              ),
            )
          }
        />
        <ChoiceField
          label={t.dialogueAddressee}
          value={item.addresseeId ?? NOBODY}
          choices={[
            { value: NOBODY, label: t.dialogueNobody },
            ...characterChoices,
          ]}
          onChange={(addresseeId) =>
            set({
              addresseeId: addresseeId === NOBODY ? undefined : addresseeId,
            })
          }
        />
      </div>
      <InspectorSection title={t.sectionDelivery}>
        <div className="grid grid-cols-2 gap-2">
          <TextField
            label={t.language}
            value={item.language}
            placeholder="lt, en, de…"
            onChange={(language) => set({ language })}
          />
          <TextField
            label={t.dialogueTone}
            value={item.tone}
            placeholder={t.dialogueTonePlaceholder}
            onChange={(tone) => set({ tone })}
          />
        </div>
        <SwitchField
          id={`voiceover-${item.id}`}
          label={t.dialogueVoiceover}
          hint={
            voiceOnlySpeaker
              ? t.dialogueVoiceoverVoiceOnlyHint
              : t.dialogueVoiceoverHint
          }
          checked={voiceOnlySpeaker || (item.voiceover ?? false)}
          disabled={voiceOnlySpeaker}
          onChange={(voiceover) => set({ voiceover })}
        />
      </InspectorSection>
      <TimingFields
        track="dialogueLines"
        sceneId={sceneId}
        item={item}
        editFilm={editFilm}
      >
        {tooLong && (
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertDescription className="gap-2">
              {withParams(t.dialogueTooLong, {
                seconds: MAX_DIALOGUE_SECONDS,
              })}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  itemActions.split({
                    track: "dialogueLines",
                    sceneId,
                    itemId: item.id,
                  })
                }
              >
                <ScissorsIcon /> {t.dialogueSplit}
              </Button>
            </AlertDescription>
          </Alert>
        )}
      </TimingFields>
    </Panel>
  );
}

function SoundInspector({
  sceneId,
  item,
  editFilm,
}: TrackItemInspectorProps<Sound>) {
  const set = (change: Partial<Sound>) =>
    editFilm((current) =>
      updateTrackItem(current, sceneId, "sounds", item.id, change),
    );
  const setDescription = (description: string) => set({ description });
  const isMusic = item.kind === "music";
  const kinds: { value: SoundKind; label: string }[] = [
    { value: "ambient", label: t.soundKindAmbient },
    { value: "music", label: t.soundKindMusic },
  ];
  return (
    <Panel
      title={t.sound}
      actions={
        <ItemActions item={{ track: "sounds", sceneId, itemId: item.id }} />
      }
    >
      <ChoiceField
        label={t.soundKind}
        value={item.kind ?? "ambient"}
        choices={kinds}
        onChange={(kind) => set({ kind })}
      />
      <TextAreaField
        label={t.soundDescription}
        value={item.description}
        onChange={setDescription}
        hint={isMusic ? t.soundMusicHint : t.soundAmbientHint}
        action={
          <>
            <PhraseSuggestions
              groups={isMusic ? MUSIC_PHRASES : SOUND_PHRASES}
              text={item.description}
              onChange={setDescription}
            />
            <AssistButton
              kind={isMusic ? "music" : "sound"}
              text={item.description}
              onResult={setDescription}
            />
          </>
        }
      />
      <TimingFields
        track="sounds"
        sceneId={sceneId}
        item={item}
        editFilm={editFilm}
      />
    </Panel>
  );
}

function CameraInspector({
  sceneId,
  item,
  editFilm,
}: TrackItemInspectorProps<CameraMove>) {
  const set = (change: Partial<CameraMove>) =>
    editFilm((current) =>
      updateTrackItem(current, sceneId, "cameraMoves", item.id, change),
    );
  return (
    <Panel
      title={t.cameraMove}
      actions={
        <ItemActions
          item={{ track: "cameraMoves", sceneId, itemId: item.id }}
        />
      }
    >
      <ChoiceField
        label={t.cameraShot}
        value={item.shotType}
        choices={choicesOf(SHOT_TYPES)}
        onChange={(shotType) => set({ shotType })}
      />
      <ChoiceField
        label={t.cameraMovement}
        value={item.movement}
        choices={choicesOf(CAMERA_MOVEMENTS)}
        onChange={(movement) => set({ movement })}
      />
      {hasAmplitudeAndSpeed(item.movement) && (
        <div className="grid grid-cols-2 gap-2">
          <ChoiceField
            label={t.cameraAmplitude}
            value={item.amplitude ?? "normal"}
            choices={choicesOf(CAMERA_AMPLITUDES)}
            onChange={(amplitude) => set({ amplitude })}
          />
          <ChoiceField
            label={t.cameraSpeed}
            value={item.speed ?? "normal"}
            choices={choicesOf(CAMERA_SPEEDS)}
            onChange={(speed) => set({ speed })}
          />
        </div>
      )}
      <TimingFields
        track="cameraMoves"
        sceneId={sceneId}
        item={item}
        editFilm={editFilm}
      />
    </Panel>
  );
}

function FilmMusicInspector({
  film,
  itemId,
  editFilm,
}: {
  film: Film;
  itemId: string;
  editFilm: EditFilm;
}) {
  const item = filmMusicOf(film).find((music) => music.id === itemId);
  if (!item) {
    return null;
  }
  const setDescription = (description: string) =>
    editFilm((current) => updateFilmMusic(current, itemId, { description }));
  return (
    <Panel
      title={t.filmMusic}
      actions={<ItemActions item={{ track: "filmMusic", itemId }} />}
    >
      <TextAreaField
        label={t.filmMusicDescription}
        value={item.description}
        onChange={setDescription}
        hint={t.filmMusicHint}
        action={
          <>
            <PhraseSuggestions
              groups={MUSIC_PHRASES}
              text={item.description}
              onChange={setDescription}
            />
            <AssistButton
              kind="music"
              text={item.description}
              onResult={setDescription}
            />
          </>
        }
      />
      <InspectorSection title={t.sectionTiming}>
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={t.start}
            value={item.startSec}
            onChange={(startSec) =>
              editFilm((current) => moveFilmMusic(current, itemId, startSec))
            }
          />
          <NumberField
            label={t.end}
            value={item.endSec}
            onChange={(endSec) =>
              editFilm((current) => resizeFilmMusic(current, itemId, endSec))
            }
          />
        </div>
      </InspectorSection>
    </Panel>
  );
}

function TrackItemInspector({
  film,
  selection,
  editFilm,
}: {
  film: Film;
  selection: Extract<Selection, { sceneId: string; itemId: string }>;
  editFilm: EditFilm;
}) {
  const scene = film.scenes.find(
    (candidate) => candidate.id === selection.sceneId,
  );
  if (!scene) {
    return null;
  }
  const { sceneId, itemId } = selection;
  switch (selection.kind) {
    case "dialogueLines": {
      const item = scene.dialogueLines.find((line) => line.id === itemId);
      return item ? (
        <DialogueInspector
          film={film}
          sceneId={sceneId}
          item={item}
          editFilm={editFilm}
        />
      ) : null;
    }
    case "sounds": {
      const item = scene.sounds.find((sound) => sound.id === itemId);
      return item ? (
        <SoundInspector
          film={film}
          sceneId={sceneId}
          item={item}
          editFilm={editFilm}
        />
      ) : null;
    }
    case "cameraMoves": {
      const item = scene.cameraMoves.find((move) => move.id === itemId);
      return item ? (
        <CameraInspector
          film={film}
          sceneId={sceneId}
          item={item}
          editFilm={editFilm}
        />
      ) : null;
    }
  }
}

function SelectedPanel({
  film,
  selection,
  editFilm,
}: {
  film: Film;
  selection: Selection;
  editFilm: EditFilm;
}) {
  switch (selection.kind) {
    case "film":
      return <FilmInspector film={film} editFilm={editFilm} />;
    case "scene": {
      const scene = film.scenes.find(
        (candidate) => candidate.id === selection.sceneId,
      );
      return scene ? (
        <SceneInspector film={film} scene={scene} editFilm={editFilm} />
      ) : (
        <FilmInspector film={film} editFilm={editFilm} />
      );
    }
    case "character":
      return (
        <CharacterInspector
          film={film}
          characterId={selection.characterId}
          editFilm={editFilm}
        />
      );
    case "filmMusic":
      return (
        <FilmMusicInspector
          film={film}
          itemId={selection.itemId}
          editFilm={editFilm}
        />
      );
    default:
      return (
        <TrackItemInspector
          film={film}
          selection={selection}
          editFilm={editFilm}
        />
      );
  }
}

/** Settings of the selected Film part; `width` comes from the splitter at its left. */
export function Inspector({ width }: { width: number }) {
  const film = useAppStore((state) => state.film);
  const selection = useAppStore((state) => state.selection);
  const select = useAppStore((state) => state.select);
  const editFilm = useAppStore((state) => state.editFilm);
  if (!film) {
    return null;
  }
  return (
    <aside
      className="flex max-w-[60vw] shrink-0 flex-col gap-4 overflow-y-auto p-4"
      style={{ width }}
    >
      {selection.kind !== "film" && (
        <Button
          variant="link"
          size="sm"
          className="self-start px-0"
          onClick={() => select({ kind: "film" })}
        >
          ← {t.filmSettings}
        </Button>
      )}
      <SelectedPanel film={film} selection={selection} editFilm={editFilm} />
    </aside>
  );
}
