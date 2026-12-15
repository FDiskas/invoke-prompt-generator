import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  AudioLinesIcon,
  ClapperboardIcon,
  GripVerticalIcon,
  ImageIcon,
  MessageSquareIcon,
  MicOffIcon,
  MusicIcon,
  ScissorsIcon,
  VideoIcon,
} from "lucide-react";
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import {
  resizeTrackItem,
  type TrackName,
  MIN_SCENE_SECONDS,
  updateScene,
} from "@/domain/filmEdits";
import type {
  CameraMove,
  Character,
  DialogueLine,
  Film,
  FilmMusic,
  Scene,
  SceneTransition,
  Sound,
} from "@/domain/schema";
import { isVoiceover } from "@/domain/segmentContext";
import type { Segment } from "@/domain/segmentation";
import { FPS, MAX_SEGMENT_FRAMES, secondsToFrames } from "@/domain/timing";
import {
  filmMusicOf,
  filmMusicSnapPoints,
  resizeFilmMusic,
} from "@/domain/filmMusic";
import {
  gridSecondsFor,
  snapOptions,
  snapOptionsFor,
  snapTime,
} from "@/domain/timelineSnap";
import {
  type DialogueLane,
  dialogueLanes,
  linesInLane,
  stackInLanes,
} from "@/domain/trackLanes";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { translate as t, withParams } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import { type Selection, useAppStore } from "@/state/appStore";
import type { DragPayload, DropTarget } from "./dropRules";
import { useSceneActions } from "./itemActions";
import { startPointerResize } from "./pointerResize";
import { useGestureEdit } from "./useGestureEdit";
import { TimelineHelp } from "./TimelineHelp";
import { TransitionIcon, transitionSummary } from "./transitionLabels";
import { TimeRuler } from "./TimeRuler";
import { clampZoom } from "./timelineZoom";

const LABEL_WIDTH_PX = 128;
/** The "drop a scene here" box after the last Scene: w-44 plus m-2 on both sides. */
const END_DROP_ZONE_PX = 192;
/** Room for a vertical scrollbar, so a fitted Film does not need a horizontal one. */
const SCROLLBAR_ALLOWANCE_PX = 16;
const WHEEL_ZOOM_SPEED = 0.0015;
const CAMERA_ROW_PX = 56;
const LANE_PX = 44;
const ITEM_INSET_PX = 6;

interface TrackStyle {
  track: TrackName;
  label: () => string;
  icon: ReactNode;
  item: string;
}

const TRACK_STYLES: readonly TrackStyle[] = [
  {
    track: "cameraMoves",
    label: () => t.cameraMoves,
    icon: <VideoIcon className="size-3.5" />,
    item: "border-sky-500 bg-sky-500/15 text-sky-950 dark:text-sky-100",
  },
  {
    track: "dialogueLines",
    label: () => t.dialogueLines,
    icon: <MessageSquareIcon className="size-3.5" />,
    item: "border-amber-500 bg-amber-500/15 text-amber-950 dark:text-amber-100",
  },
  {
    track: "sounds",
    label: () => t.sounds,
    icon: <AudioLinesIcon className="size-3.5" />,
    item: "border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100",
  },
];

function trackStyle(track: TrackName): TrackStyle {
  const style = TRACK_STYLES.find((candidate) => candidate.track === track);
  if (!style) {
    throw new Error(`No style for track ${track}`);
  }
  return style;
}

/** Background music and voiceover lines get their own icon, so they stand out on their row. */
function itemIcon(
  film: Film,
  track: TrackName,
  item: DialogueLine | Sound | CameraMove,
): ReactNode {
  if (track === "sounds" && (item as Sound).kind === "music") {
    return <MusicIcon className="size-3.5" />;
  }
  if (track === "dialogueLines" && isVoiceover(film, item as DialogueLine)) {
    return <MicOffIcon className="size-3.5" />;
  }
  return trackStyle(track).icon;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function itemLabel(
  film: Film,
  track: TrackName,
  item: DialogueLine | Sound | CameraMove,
): string {
  if (track === "dialogueLines") {
    const line = item as DialogueLine;
    const speaker =
      film.characters.find((character) => character.id === line.speakerId)
        ?.name ?? "?";
    return `${speaker}: ${line.text || "…"}`;
  }
  if (track === "sounds") {
    return (item as Sound).description || t.sound;
  }
  const move = item as CameraMove;
  return `${capitalize(move.shotType)} · ${move.movement}`;
}

function isSelected(
  selection: Selection,
  track: TrackName,
  itemId: string,
): boolean {
  return selection.kind === track && selection.itemId === itemId;
}

/** Vertical place of an item inside its drop zone. */
interface ItemRow {
  topPx: number;
  heightPx: number;
}

function rowOf(lane: number, laneHeightPx: number): ItemRow {
  return {
    topPx: lane * laneHeightPx + ITEM_INSET_PX,
    heightPx: laneHeightPx - 2 * ITEM_INSET_PX,
  };
}

interface TimelineBlockProps {
  draggable: { id: string; payload: DragPayload };
  placement: {
    startSec: number;
    endSec: number;
    pixelsPerSecond: number;
    row: ItemRow;
  };
  look: { icon: ReactNode; colors: string; label: string; title: string };
  selected: boolean;
  onSelect: () => void;
  onResize: (endSec: number) => void;
}

/** One draggable item on the Timeline, with a resize handle at its end. */
function TimelineBlock({
  draggable,
  placement,
  look,
  selected,
  onSelect,
  onResize,
}: TimelineBlockProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: draggable.id, data: draggable.payload });
  const { startSec, endSec, pixelsPerSecond, row } = placement;
  const seconds = `${startSec.toFixed(1)}–${endSec.toFixed(1)} s`;

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onSelect}
      style={{
        left: startSec * pixelsPerSecond,
        width: Math.max(10, (endSec - startSec) * pixelsPerSecond),
        top: row.topPx,
        height: row.heightPx,
        transform: transform
          ? `translate(${transform.x}px, ${transform.y}px)`
          : undefined,
      }}
      className={cn(
        "group absolute flex cursor-grab items-center gap-1.5 overflow-hidden rounded-md border border-l-4 px-2 text-xs shadow-xs select-none active:cursor-grabbing",
        look.colors,
        selected && "ring-2 ring-ring ring-offset-1 ring-offset-background",
        isDragging && "z-10 opacity-80 shadow-lg",
      )}
      title={`${look.title}\n${seconds}`}
    >
      <span className="shrink-0 opacity-70">{look.icon}</span>
      <span className="truncate font-medium">{look.label}</span>
      <div
        className="absolute top-0 right-0 bottom-0 w-2 cursor-ew-resize opacity-0 transition-opacity group-hover:opacity-100 hover:bg-foreground/20"
        onPointerDown={(event) =>
          startPointerResize(event, endSec, {
            pixelsPerUnit: pixelsPerSecond,
            onResize,
          })
        }
      />
    </div>
  );
}

interface TrackItemProps {
  scene: Scene;
  track: TrackName;
  item: DialogueLine | Sound | CameraMove;
  pixelsPerSecond: number;
  row: ItemRow;
}

function TrackItem({
  scene,
  track,
  item,
  pixelsPerSecond,
  row,
}: TrackItemProps) {
  const film = useAppStore((state) => state.film);
  const selection = useAppStore((state) => state.selection);
  const select = useAppStore((state) => state.select);
  const editFilm = useAppStore((state) => state.editFilm);
  if (!film) {
    return null;
  }
  const label = itemLabel(film, track, item);
  const ref = { sceneId: scene.id, track, itemId: item.id };

  return (
    <TimelineBlock
      draggable={{
        id: `item-${item.id}`,
        payload: { kind: "existingItem", ...ref },
      }}
      placement={{ ...item, pixelsPerSecond, row }}
      look={{
        icon: itemIcon(film, track, item),
        colors: trackStyle(track).item,
        label:
          track === "dialogueLines"
            ? (item as DialogueLine).text || "…"
            : label,
        title: label,
      }}
      selected={isSelected(selection, track, item.id)}
      onSelect={() => select({ kind: track, ...ref })}
      onResize={(endSec) =>
        editFilm((current) => {
          const currentScene =
            current.scenes.find((candidate) => candidate.id === scene.id) ??
            scene;
          const snapped = snapTime(
            endSec,
            snapOptions(currentScene, pixelsPerSecond, item.id),
          );
          return resizeTrackItem(current, ref, snapped);
        })
      }
    />
  );
}

const FILM_MUSIC_COLORS =
  "border-violet-500 bg-violet-500/15 text-violet-950 dark:text-violet-100";

function FilmMusicItem({
  item,
  pixelsPerSecond,
  row,
}: {
  item: FilmMusic;
  pixelsPerSecond: number;
  row: ItemRow;
}) {
  const selection = useAppStore((state) => state.selection);
  const select = useAppStore((state) => state.select);
  const editFilm = useAppStore((state) => state.editFilm);
  const label = item.description || t.filmMusic;

  return (
    <TimelineBlock
      draggable={{
        id: `film-music-${item.id}`,
        payload: { kind: "existingFilmMusic", itemId: item.id },
      }}
      placement={{ ...item, pixelsPerSecond, row }}
      look={{
        icon: <MusicIcon className="size-3.5" />,
        colors: FILM_MUSIC_COLORS,
        label,
        title: label,
      }}
      selected={selection.kind === "filmMusic" && selection.itemId === item.id}
      onSelect={() => select({ kind: "filmMusic", itemId: item.id })}
      onResize={(endSec) =>
        editFilm((current) =>
          resizeFilmMusic(
            current,
            item.id,
            snapTime(
              endSec,
              snapOptionsFor(
                filmMusicSnapPoints(current, item.id),
                pixelsPerSecond,
              ),
            ),
          ),
        )
      }
    />
  );
}

/** Film music under all Scenes, on the Film's own time. */
function FilmMusicRow({
  film,
  totalSec,
  pixelsPerSecond,
}: {
  film: Film;
  totalSec: number;
  pixelsPerSecond: number;
}) {
  const music = filmMusicOf(film);
  const lanes = stackInLanes(music);
  const heightPx = Math.max(1, lanes.laneCount) * LANE_PX;
  return (
    <div className="flex">
      <div
        className="sticky left-0 z-20 flex shrink-0 items-start gap-2 border-r border-b bg-background px-3 pt-3.5 text-xs font-medium text-muted-foreground"
        style={{ width: LABEL_WIDTH_PX, height: heightPx + 1 }}
        title={t.filmMusicHint}
      >
        <MusicIcon className="size-3.5" /> {t.filmMusicTrack}
      </div>
      <DropZone
        id="film-music"
        target={{ kind: "filmMusic" }}
        className="relative border-b bg-violet-500/5"
      >
        <div style={{ height: heightPx, width: totalSec * pixelsPerSecond }}>
          {music.map((item) => (
            <FilmMusicItem
              key={item.id}
              item={item}
              pixelsPerSecond={pixelsPerSecond}
              row={rowOf(lanes.laneOf.get(item.id) ?? 0, LANE_PX)}
            />
          ))}
        </div>
      </DropZone>
    </div>
  );
}

interface DropZoneProps {
  id: string;
  target: DropTarget;
  className?: string;
  children?: ReactNode;
}

function DropZone({ id, target, className, children }: DropZoneProps) {
  const { setNodeRef, isOver } = useDroppable({ id, data: target });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        className,
        isOver && "bg-primary/10 ring-2 ring-primary/40 ring-inset",
      )}
    >
      {children}
    </div>
  );
}

/** The grip that drags a Scene to another place; the rest of the header selects the Scene. */
function SceneMoveHandle({ sceneId }: { sceneId: string }) {
  const payload: DragPayload = { kind: "existingScene", sceneId };
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: `scene-move-${sceneId}`,
    data: payload,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      title={t.sceneMoveHandle}
      aria-label={t.sceneMoveHandle}
      className="flex h-full w-6 shrink-0 cursor-grab items-center justify-center text-muted-foreground hover:bg-foreground/10 hover:text-foreground active:cursor-grabbing"
    >
      <GripVerticalIcon className="size-4" />
    </div>
  );
}

function CharacterAvatars({
  characters,
}: {
  characters: readonly Character[];
}) {
  if (characters.length === 0) {
    return (
      <span className="text-muted-foreground">{t.timelineNoCharacters}</span>
    );
  }
  return (
    <span className="flex -space-x-1.5">
      {characters.map((character) => (
        <span
          key={character.id}
          title={character.name}
          className="flex size-5 items-center justify-center rounded-full border-2 border-background bg-primary text-[10px] font-semibold text-primary-foreground"
        >
          {character.name.charAt(0).toUpperCase()}
        </span>
      ))}
    </span>
  );
}

/** Rows the Timeline shows, the same in every Scene. */
interface TrackLayout {
  dialogueLanes: readonly DialogueLane[];
  soundLaneCount: number;
}

function trackLayout(film: Film): TrackLayout {
  return {
    dialogueLanes: dialogueLanes(film),
    soundLaneCount: Math.max(
      1,
      ...film.scenes.map((scene) => stackInLanes(scene.sounds).laneCount),
    ),
  };
}

interface TrackRowsProps {
  film: Film;
  scene: Scene;
  pixelsPerSecond: number;
  layout: TrackLayout;
}

function TrackRows({ film, scene, pixelsPerSecond, layout }: TrackRowsProps) {
  const sounds = stackInLanes(scene.sounds);
  return (
    <>
      <DropZone
        id={`scene-${scene.id}-cameraMoves`}
        target={{ kind: "sceneTrack", sceneId: scene.id, track: "cameraMoves" }}
        className="relative border-b"
      >
        <div style={{ height: CAMERA_ROW_PX }}>
          {scene.cameraMoves.map((item) => (
            <TrackItem
              key={item.id}
              scene={scene}
              track="cameraMoves"
              item={item}
              pixelsPerSecond={pixelsPerSecond}
              row={rowOf(0, CAMERA_ROW_PX)}
            />
          ))}
        </div>
      </DropZone>
      {layout.dialogueLanes.map((lane) => (
        <DropZone
          key={lane.speaker?.id ?? "unknown"}
          id={`scene-${scene.id}-dialogue-${lane.speaker?.id ?? "unknown"}`}
          target={{
            kind: "sceneTrack",
            sceneId: scene.id,
            track: "dialogueLines",
            speakerId: lane.speaker?.id,
          }}
          className="relative border-b border-dashed"
        >
          <div style={{ height: LANE_PX }}>
            {linesInLane(film, scene.dialogueLines, lane).map((item) => (
              <TrackItem
                key={item.id}
                scene={scene}
                track="dialogueLines"
                item={item}
                pixelsPerSecond={pixelsPerSecond}
                row={rowOf(0, LANE_PX)}
              />
            ))}
          </div>
        </DropZone>
      ))}
      <DropZone
        id={`scene-${scene.id}-sounds`}
        target={{ kind: "sceneTrack", sceneId: scene.id, track: "sounds" }}
        className="relative border-t border-b"
      >
        <div style={{ height: layout.soundLaneCount * LANE_PX }}>
          {scene.sounds.map((item) => (
            <TrackItem
              key={item.id}
              scene={scene}
              track="sounds"
              item={item}
              pixelsPerSecond={pixelsPerSecond}
              row={rowOf(sounds.laneOf.get(item.id) ?? 0, LANE_PX)}
            />
          ))}
        </div>
      </DropZone>
    </>
  );
}

/** How this Scene joins the one before, on the border between their headers. */
function SceneJoinBadge({
  transition,
  onClick,
}: {
  transition: SceneTransition | undefined;
  onClick: () => void;
}) {
  const kind = transition?.kind ?? "seamless";
  const summary = transitionSummary(transition);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={withParams(t.timelineSceneJoin, { transition: summary })}
          onClick={onClick}
          className={cn(
            "absolute top-8 left-0 z-20 -translate-x-1/2 -translate-y-1/2",
            "flex size-6 items-center justify-center rounded-full border bg-background shadow-xs",
            kind === "seamless"
              ? "text-muted-foreground/60"
              : "border-primary text-foreground",
          )}
        >
          <TransitionIcon kind={kind} className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{summary}</TooltipContent>
    </Tooltip>
  );
}

const MAX_SEGMENT_SECONDS_LABEL = (MAX_SEGMENT_FRAMES / FPS).toFixed(1);

/**
 * Where the app cuts a long Scene into two Segments. The dashed line lets clicks through; its label
 * explains the cut and turns it into a real Scene split.
 */
function SegmentBoundaryMarker({
  leftPx,
  segmentNumber,
  onSplit,
}: {
  leftPx: number;
  segmentNumber: number;
  onSplit: () => void;
}) {
  return (
    <div
      className="pointer-events-none absolute top-16 bottom-0 z-10 border-l border-dashed border-destructive/70"
      style={{ left: leftPx }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onSplit}
            className="pointer-events-auto absolute -top-0.5 left-0.5 flex items-center gap-0.5 rounded bg-destructive/80 px-1 text-[10px] text-white hover:bg-destructive"
          >
            <ScissorsIcon className="size-2.5" />#{segmentNumber}
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-72">
          {withParams(t.timelineSegmentBoundary, {
            number: segmentNumber,
            seconds: MAX_SEGMENT_SECONDS_LABEL,
          })}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}

interface SceneColumnProps {
  scene: Scene;
  sceneIndex: number;
  pixelsPerSecond: number;
  layout: TrackLayout;
  boundaries: readonly { frame: number; segmentIndex: number }[];
}

function SceneColumn({
  scene,
  sceneIndex,
  pixelsPerSecond,
  layout,
  boundaries,
}: SceneColumnProps) {
  const film = useAppStore((state) => state.film);
  const selection = useAppStore((state) => state.selection);
  const select = useAppStore((state) => state.select);
  const resize = useGestureEdit();
  const sceneActions = useSceneActions();
  const imageUrl = useAppStore((state) =>
    scene.startImageId ? state.imageUrls[scene.startImageId] : undefined,
  );
  if (!film) {
    return null;
  }
  const characters = film.characters.filter((character) =>
    scene.characterIds.includes(character.id),
  );
  const sceneSelected =
    selection.kind === "scene" && selection.sceneId === scene.id;

  return (
    <div
      className="relative shrink-0 border-r-2 border-foreground/20"
      style={{ width: scene.durationSec * pixelsPerSecond }}
    >
      <DropZone
        id={`scene-${scene.id}-characters`}
        target={{ kind: "sceneCharacters", sceneId: scene.id }}
        className={cn(
          "flex h-16 border-b bg-background transition-colors",
          sceneSelected && "bg-primary/10",
        )}
      >
        <SceneMoveHandle sceneId={scene.id} />
        <button
          type="button"
          className="flex h-full min-w-0 flex-1 items-center gap-2 overflow-hidden pr-2 text-left"
          onClick={() => select({ kind: "scene", sceneId: scene.id })}
        >
          {imageUrl ? (
            <img
              src={imageUrl}
              alt=""
              className="h-10 w-14 shrink-0 rounded object-cover"
            />
          ) : (
            <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded border border-dashed text-muted-foreground">
              <ImageIcon className="size-4" />
            </span>
          )}
          <span className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-sm font-semibold">
              {sceneIndex + 1}. {scene.title}
            </span>
            <span className="flex items-center gap-2 text-xs">
              <span className="rounded bg-muted px-1.5 py-0.5 tabular-nums">
                {scene.durationSec.toFixed(1)} s
              </span>
              <CharacterAvatars characters={characters} />
            </span>
          </span>
        </button>
      </DropZone>
      {sceneIndex > 0 && (
        <SceneJoinBadge
          transition={scene.transition}
          onClick={() => select({ kind: "scene", sceneId: scene.id })}
        />
      )}
      <TrackRows
        film={film}
        scene={scene}
        pixelsPerSecond={pixelsPerSecond}
        layout={layout}
      />
      {boundaries.map(({ frame, segmentIndex }) => (
        <SegmentBoundaryMarker
          key={frame}
          leftPx={(frame / FPS) * pixelsPerSecond}
          segmentNumber={segmentIndex + 1}
          onSplit={() => sceneActions.split(scene, frame / FPS)}
        />
      ))}
      <div
        className="absolute top-0 -right-1.5 bottom-0 z-10 w-3 cursor-ew-resize hover:bg-primary/30"
        title={t.timelineResizeScene}
        onPointerDown={(event) =>
          startPointerResize(event, scene.durationSec, {
            pixelsPerUnit: pixelsPerSecond,
            onResize: (seconds) => {
              const grid = {
                points: [],
                thresholdSec: 0,
                gridSec: gridSecondsFor(pixelsPerSecond),
              };
              const durationSec = Math.max(
                MIN_SCENE_SECONDS,
                snapTime(seconds, grid),
              );
              resize.edit((start) =>
                updateScene(start, scene.id, { durationSec }),
              );
            },
            onEnd: resize.end,
          })
        }
      />
    </div>
  );
}

function dialogueLaneLabel(film: Film, lane: DialogueLane): ReactNode {
  if (lane.speaker) {
    return (
      <>
        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-[10px] font-semibold text-amber-950 dark:text-amber-100">
          {lane.speaker.name.charAt(0).toUpperCase()}
        </span>
        <span className="truncate">{lane.speaker.name}</span>
      </>
    );
  }
  return film.characters.length === 0
    ? t.dialogueLines
    : t.timelineUnknownSpeaker;
}

/** Names of the rows, in the sticky column at the left of the Timeline. */
function TrackLabels({ film, layout }: { film: Film; layout: TrackLayout }) {
  const camera = trackStyle("cameraMoves");
  const dialogue = trackStyle("dialogueLines");
  const sounds = trackStyle("sounds");
  return (
    <>
      <div
        className="flex items-center gap-2 border-b px-3"
        style={{ height: CAMERA_ROW_PX + 1 }}
      >
        {camera.icon} {camera.label()}
      </div>
      {layout.dialogueLanes.map((lane) => (
        <div
          key={lane.speaker?.id ?? "unknown"}
          className="flex items-center gap-2 border-b border-dashed px-3"
          style={{ height: LANE_PX + 1 }}
          title={dialogue.label()}
        >
          <span className="shrink-0">{dialogue.icon}</span>
          {dialogueLaneLabel(film, lane)}
        </div>
      ))}
      <div
        className="flex items-start gap-2 border-t border-b px-3 pt-3.5"
        style={{ height: layout.soundLaneCount * LANE_PX + 2 }}
      >
        {sounds.icon} {sounds.label()}
      </div>
    </>
  );
}

/** Segment Boundaries inside one Scene, in frames from the Scene start. */
function boundariesInScene(
  segments: readonly Segment[],
  sceneId: string,
  sceneStartFrame: number,
) {
  return segments
    .filter(
      (segment) =>
        segment.sceneId === sceneId && segment.filmStartFrame > sceneStartFrame,
    )
    .map((segment) => ({
      frame: segment.filmStartFrame - sceneStartFrame,
      segmentIndex: segment.index,
    }));
}

interface ZoomAnchor {
  timeSec: number;
  offsetPx: number;
}

/** A tilt wheel, a side wheel or a sideways trackpad swipe: the browser scrolls the Timeline itself. */
function isSidewaysWheel(event: WheelEvent): boolean {
  return Math.abs(event.deltaX) > Math.abs(event.deltaY);
}

const PAN_THRESHOLD_PX = 3;
const LEFT_BUTTON = 0;
const MIDDLE_BUTTON = 1;
/** Elements that handle the pointer themselves; dnd-kit gives draggable items role="button". */
const OWN_POINTER_ELEMENTS =
  'button, input, textarea, select, a, [role="button"]';

function handlesPointerItself(target: EventTarget): boolean {
  return (
    target instanceof Element && target.closest(OWN_POINTER_ELEMENTS) !== null
  );
}

/**
 * Pans the Timeline while the empty space is dragged with the left button, or anywhere with the
 * middle button. Items, resize handles and buttons keep their own drag.
 */
function startPan(event: ReactPointerEvent<HTMLDivElement>): void {
  const isMiddle = event.button === MIDDLE_BUTTON;
  const isEmptySpace =
    event.button === LEFT_BUTTON && !handlesPointerItself(event.target);
  if (!isMiddle && !isEmptySpace) {
    return;
  }
  if (isMiddle) {
    event.preventDefault();
  }
  const element = event.currentTarget;
  const origin = {
    x: event.clientX,
    y: event.clientY,
    left: element.scrollLeft,
    top: element.scrollTop,
  };
  let panning = false;
  const handleMove = (moveEvent: PointerEvent) => {
    const dx = moveEvent.clientX - origin.x;
    const dy = moveEvent.clientY - origin.y;
    if (!panning && Math.hypot(dx, dy) < PAN_THRESHOLD_PX) {
      return;
    }
    panning = true;
    element.style.cursor = "grabbing";
    element.scrollLeft = origin.left - dx;
    element.scrollTop = origin.top - dy;
  };
  const handleUp = () => {
    element.style.cursor = "";
    window.removeEventListener("pointermove", handleMove);
    window.removeEventListener("pointerup", handleUp);
  };
  window.addEventListener("pointermove", handleMove);
  window.addEventListener("pointerup", handleUp);
}

/** Zooms the Timeline with the mouse wheel and keeps the time under the cursor in place. */
function useWheelZoom(
  pixelsPerSecond: number,
  onZoom: (pixelsPerSecond: number) => void,
) {
  const scroller = useRef<HTMLDivElement>(null);
  const zoom = useRef(pixelsPerSecond);
  const anchor = useRef<ZoomAnchor | undefined>(undefined);
  zoom.current = pixelsPerSecond;

  useEffect(() => {
    const element = scroller.current;
    if (!element) {
      return;
    }
    const handleWheel = (event: WheelEvent) => {
      if (event.shiftKey || isSidewaysWheel(event)) {
        return;
      }
      event.preventDefault();
      const offsetPx =
        event.clientX - element.getBoundingClientRect().left - LABEL_WIDTH_PX;
      const timeSec = (element.scrollLeft + offsetPx) / zoom.current;
      const next = zoom.current * Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED);
      anchor.current = { timeSec, offsetPx };
      onZoom(clampZoom(next));
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [onZoom]);

  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && anchor.current) {
      element.scrollLeft =
        anchor.current.timeSec * pixelsPerSecond - anchor.current.offsetPx;
      anchor.current = undefined;
    }
  }, [pixelsPerSecond]);

  return scroller;
}

/** The width that Scenes can fill in a Timeline of this width, without the labels and the end box. */
export function sceneAreaWidth(timelineWidthPx: number): number {
  return (
    timelineWidthPx - LABEL_WIDTH_PX - END_DROP_ZONE_PX - SCROLLBAR_ALLOWANCE_PX
  );
}

interface TimelineProps {
  pixelsPerSecond: number;
  onZoom: (pixelsPerSecond: number) => void;
  segments: readonly Segment[];
}

export function Timeline({ pixelsPerSecond, onZoom, segments }: TimelineProps) {
  const film = useAppStore((state) => state.film);
  const scroller = useWheelZoom(pixelsPerSecond, onZoom);
  if (!film) {
    return null;
  }
  const totalSec = film.scenes.reduce(
    (sum, scene) => sum + scene.durationSec,
    0,
  );
  const layout = trackLayout(film);
  let sceneStartFrame = 0;

  return (
    <div
      ref={scroller}
      data-timeline-scroller
      className="relative min-h-0 flex-auto overflow-auto bg-muted/30 select-none"
      onPointerDown={startPan}
    >
      <div className="inline-flex min-w-full flex-col">
        <div className="sticky top-0 z-20 flex">
          <div
            className="sticky left-0 z-30 flex shrink-0 items-center border-r border-b bg-background px-3 text-[10px] text-muted-foreground"
            style={{ width: LABEL_WIDTH_PX }}
          >
            <TimelineHelp />
          </div>
          <TimeRuler totalSec={totalSec} pixelsPerSecond={pixelsPerSecond} />
        </div>
        <div className="flex">
          <div
            className="sticky left-0 z-20 flex shrink-0 flex-col border-r bg-background text-xs font-medium text-muted-foreground"
            style={{ width: LABEL_WIDTH_PX }}
          >
            <div className="flex h-16 items-center gap-2 border-b px-3">
              <ClapperboardIcon className="size-3.5" /> {t.scenes}
            </div>
            <TrackLabels film={film} layout={layout} />
          </div>
          {film.scenes.map((scene, sceneIndex) => {
            const boundaries = boundariesInScene(
              segments,
              scene.id,
              sceneStartFrame,
            );
            sceneStartFrame += secondsToFrames(scene.durationSec);
            return (
              <SceneColumn
                key={scene.id}
                scene={scene}
                sceneIndex={sceneIndex}
                pixelsPerSecond={pixelsPerSecond}
                layout={layout}
                boundaries={boundaries}
              />
            );
          })}
          <DropZone
            id="timeline-end"
            target={{ kind: "timelineEnd" }}
            className={cn(
              "m-2 flex shrink-0 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 text-center text-xs text-muted-foreground",
              film.scenes.length === 0 ? "w-80" : "w-44",
            )}
          >
            <ClapperboardIcon className="size-6" />
            {film.scenes.length === 0 ? t.timelineEmpty : t.timelineDropScene}
          </DropZone>
        </div>
        {film.scenes.length > 0 && (
          <FilmMusicRow
            film={film}
            totalSec={totalSec}
            pixelsPerSecond={pixelsPerSecond}
          />
        )}
      </div>
    </div>
  );
}
