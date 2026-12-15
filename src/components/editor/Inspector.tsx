import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CopyIcon,
  DicesIcon,
  ScissorsIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  ChoiceField,
  choicesOf,
  Field,
  NumberField,
  SwitchField,
  TextAreaField,
  TextField,
} from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { randomSeed } from "@/domain/factories";
import {
  renameCharacter,
  setSceneDescription,
  MIN_SCENE_SECONDS,
  moveScene,
  removeCharacter,
  removeCharacterFromScene,
  removeScene,
  setDialogueSpeaker,
  setDialogueText,
  splitDialogueLine,
  type TrackName,
  updateCharacter,
  updateScene,
  updateTrackItem,
} from "@/domain/filmEdits";
import {
  ASPECT_RATIOS,
  CAMERA_AMPLITUDES,
  CAMERA_MOVEMENTS,
  CAMERA_SPEEDS,
  type CameraMove,
  type ContinuityMode,
  type DialogueLine,
  type Film,
  type QualityLevel,
  type Scene,
  SHOT_TYPES,
  type Sound,
  type SoundKind,
} from "@/domain/schema";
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
import { cn } from "@/lib/utils";
import { type Selection, useAppStore } from "@/state/appStore";
import { AssistButton, ImagePicker, LoraListEditor } from "./inspectorWidgets";
import { useItemActions, useSceneActions } from "./itemActions";
import { StyleField } from "./StyleField";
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
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={onDelete}
      aria-label={t.delete}
    >
      <Trash2Icon />
    </Button>
  );
}

/** Duplicate and delete buttons for the selected Timeline item. */
function ItemActions({ item }: { item: ItemRef }) {
  const actions = useItemActions();
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => actions.duplicate(item)}
        aria-label={t.duplicate}
        title={t.duplicate}
      >
        <CopyIcon />
      </Button>
      <DeleteButton onDelete={() => actions.remove(item)} />
    </>
  );
}

function FilmInspector({ film, editFilm }: { film: Film; editFilm: EditFilm }) {
  const set = (change: Partial<Film>) =>
    editFilm((current) => ({ ...current, ...change }));
  const qualities: { value: QualityLevel; label: string }[] = [
    { value: "low", label: t.qualityLow },
    { value: "medium", label: t.qualityMedium },
    { value: "high", label: t.qualityHigh },
    { value: "ultra", label: t.qualityUltra },
  ];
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
  const turboLoraHint = turboLora
    ? withParams(t.turboLoraUses, { name: turboLora.name })
    : t.turboLoraPickInSettings;

  return (
    <Panel title={t.filmSettings}>
      <TextField
        label={t.title}
        value={film.title}
        onChange={(title) => set({ title })}
      />
      <p className="text-xs text-muted-foreground">
        {withParams(t.filmScenesTotal, { seconds: scenesSec.toFixed(1) })}
      </p>
      <StyleField
        value={film.style}
        onChange={(style) => set({ style })}
        hint={t.styleFilmHint}
      />
      <ChoiceField
        label={t.quality}
        value={film.quality}
        choices={qualities}
        onChange={(quality) => set({ quality })}
      />
      <ChoiceField
        label={t.aspectRatio}
        value={film.aspectRatio}
        choices={choicesOf(ASPECT_RATIOS)}
        onChange={(aspectRatio) => set({ aspectRatio })}
      />
      <ChoiceField
        label={t.continuityMode}
        value={film.continuityMode}
        choices={continuityModes}
        onChange={(continuityMode) => set({ continuityMode })}
      />
      <p className="text-xs text-muted-foreground">
        {film.continuityMode === "reference"
          ? t.continuityReferenceHint
          : t.continuityFrameChainHint}
      </p>
      {(transformer || film.continuityMode === "reference") && (
        <p
          className={cn(
            "text-xs",
            transformer ? "text-muted-foreground" : "text-destructive",
          )}
        >
          {transformer
            ? withParams(t.continuityTransformerUses, {
                name: transformer.name,
              })
            : t.continuityTransformerMissing}
        </p>
      )}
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
  const select = useAppStore((state) => state.select);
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
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() =>
              editFilm((current) => moveScene(current, scene.id, -1))
            }
            aria-label={t.moveLeft}
          >
            <ArrowLeftIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() =>
              editFilm((current) => moveScene(current, scene.id, 1))
            }
            aria-label={t.moveRight}
          >
            <ArrowRightIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => sceneActions.duplicate(scene.id)}
            aria-label={t.duplicateScene}
            title={t.duplicateScene}
          >
            <CopyIcon />
          </Button>
          <DeleteButton
            onDelete={() => {
              editFilm((current) => removeScene(current, scene.id));
              select({ kind: "film" });
            }}
          />
        </>
      }
    >
      <TextField
        label={t.title}
        value={scene.title}
        onChange={(title) => set({ title })}
      />
      <StyleField
        key={scene.id}
        value={scene.style}
        onChange={(style) => set({ style })}
        filmStyle={film.style ?? ""}
        hint={t.styleSceneHint}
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
      <ImagePicker
        label={t.sceneStartImage}
        imageId={scene.startImageId}
        onChange={(startImageId) => set({ startImageId })}
      />
      {!isFirstScene && (
        <TransitionField
          value={scene.transition}
          onChange={(transition) => set({ transition })}
        />
      )}
      <Field
        label={t.characters}
        hint={characters.length === 0 ? t.sceneCharactersHint : undefined}
      >
        <div className="flex flex-wrap gap-1">
          {characters.map((character) => (
            <span
              key={character.id}
              className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs"
            >
              {character.name}
              <button
                type="button"
                aria-label={t.remove}
                onClick={() =>
                  editFilm((current) =>
                    removeCharacterFromScene(current, scene.id, character.id),
                  )
                }
              >
                <XIcon className="size-3" />
              </button>
            </span>
          ))}
        </div>
      </Field>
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
      <TextAreaField
        label={t.characterVoice}
        value={character.voice}
        rows={2}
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
      <ImagePicker
        label={t.characterReferenceImage}
        imageId={character.referenceImageId}
        onChange={(referenceImageId) => set({ referenceImageId })}
      />
      {film.continuityMode === "frameChain" && character.referenceImageId && (
        <p className="text-xs text-muted-foreground">
          {t.characterImageUnusedHint}
        </p>
      )}
      <LoraListEditor
        label={t.characterLoras}
        loras={character.loras}
        onChange={(loras) => set({ loras })}
      />
    </Panel>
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
}: {
  track: TrackName;
  sceneId: string;
  item: { id: string; startSec: number; endSec: number };
  editFilm: EditFilm;
}) {
  return (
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

  return (
    <Panel
      title={t.dialogueLine}
      actions={
        <ItemActions
          item={{ track: "dialogueLines", sceneId, itemId: item.id }}
        />
      }
    >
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
          set({ addresseeId: addresseeId === NOBODY ? undefined : addresseeId })
        }
      />
      <TextAreaField
        label={t.dialogueText}
        value={item.text}
        rows={3}
        onChange={(text) =>
          editFilm((current) => setDialogueText(current, sceneId, item, text))
        }
      />
      <TextField
        label={t.language}
        value={item.language}
        placeholder="lt, en, de…"
        onChange={(language) => set({ language })}
      />
      <TextField
        label={t.dialogueTone}
        value={item.tone}
        onChange={(tone) => set({ tone })}
      />
      <SwitchField
        id={`voiceover-${item.id}`}
        label={t.dialogueVoiceover}
        hint={t.dialogueVoiceoverHint}
        checked={item.voiceover ?? false}
        onChange={(voiceover) => set({ voiceover })}
      />
      <TimingFields
        track="dialogueLines"
        sceneId={sceneId}
        item={item}
        editFilm={editFilm}
      />
      {tooLong && (
        <div className="flex flex-col gap-2 rounded-md border border-destructive p-2 text-xs">
          <p>
            {withParams(t.dialogueTooLong, { seconds: MAX_DIALOGUE_SECONDS })}
          </p>
          <Button
            size="sm"
            variant="outline"
            className="self-start"
            onClick={() =>
              editFilm((current) => splitDialogueLine(current, sceneId, item))
            }
          >
            <ScissorsIcon /> {t.dialogueSplit}
          </Button>
        </div>
      )}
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
        action={
          <AssistButton
            kind={item.kind === "music" ? "music" : "sound"}
            text={item.description}
            onResult={setDescription}
          />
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
      <p className="text-xs text-muted-foreground">{t.filmMusicHint}</p>
      <TextAreaField
        label={t.filmMusicDescription}
        value={item.description}
        onChange={setDescription}
        action={
          <AssistButton
            kind="music"
            text={item.description}
            onResult={setDescription}
          />
        }
      />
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

export function Inspector() {
  const film = useAppStore((state) => state.film);
  const selection = useAppStore((state) => state.selection);
  const select = useAppStore((state) => state.select);
  const editFilm = useAppStore((state) => state.editFilm);
  if (!film) {
    return null;
  }
  return (
    <aside className="flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l p-4">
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
