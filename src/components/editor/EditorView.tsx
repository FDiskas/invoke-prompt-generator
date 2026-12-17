import {
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  type Modifier,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { ArrowLeftIcon, DownloadIcon, SettingsIcon } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { BrandLink } from "@/components/brand/BrandLink";
import { IconButton } from "@/components/feedback/IconButton";
import { ThemeToggle } from "@/components/feedback/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { createCharacter } from "@/domain/factories";
import { addCharacter } from "@/domain/filmEdits";
import { filmMusicOf } from "@/domain/filmMusic";
import { type CopiedItem, copyItem } from "@/domain/itemCopies";
import type { Character, Film, Scene } from "@/domain/schema";
import { resolveSegments } from "@/domain/segmentPrompts";
import {
  filmNotices,
  totalSceneSeconds,
  validateFilm,
} from "@/domain/validation";
import { translate as t, withParams } from "@/i18n/translate";
import { blocksExport } from "@/invoke/invokeSetup";
import { LANDING_PATH_FROM_APP } from "@/landing/content";
import { cn } from "@/lib/utils";
import { describeError } from "@/services/errorMessage";
import { downloadFilmWorkflow } from "@/services/workflowExport";
import { type Selection, useAppStore } from "@/state/appStore";
import { referencedImageIds } from "@/storage/catalogTransfer";
import {
  applyDrop,
  type DragPayload,
  type Drop,
  type DropResult,
  type DropTarget,
  snappedFilmMusicStart,
  snappedItemStart,
} from "./dropRules";
import { FilmDraftButton } from "./FilmDraftDialog";
import { FilmIssues } from "./FilmIssues";
import { HistoryButtons } from "./HistoryButtons";
import {
  selectedItem,
  selectedSceneId,
  useItemActions,
  useSceneActions,
} from "./itemActions";
import { Inspector } from "./Inspector";
import {
  DEFAULT_INSPECTOR_PX,
  InspectorSplitter,
  useInspectorWidth,
} from "./InspectorSplitter";
import { LIBRARY_WIDTH_CLASS, Library } from "./Library";
import { SegmentsPanel } from "./SegmentsPanel";
import { SaveControl, UnsavedChangesGuard } from "./SaveControl";
import { showNeedSpeakerToast } from "./NeedSpeakerToast";
import { SelectionActions } from "./SelectionActions";
import { ZoomControls } from "./ZoomControls";
import { sceneAreaWidth, Timeline } from "./Timeline";
import {
  clampZoom,
  fitZoom,
  forgetZoom,
  storedZoom,
  storeZoom,
} from "./timelineZoom";
import { TimelineSplitter, useTimelineHeight } from "./TimelineSplitter";
import { useInvokeSetupIssues } from "./useInvokeSetupIssues";

const DRAG_ACTIVATION_PX = 5;
const DEFAULT_PIXELS_PER_SECOND = 16;

function ToolbarDivider() {
  return <Separator orientation="vertical" className="mx-1.5 h-5!" />;
}

function isNewElement(payload: DragPayload): boolean {
  return payload.kind === "newItem" || payload.kind === "newFilmMusic";
}

function needsFirstCharacter(film: Film, payload: DragPayload): boolean {
  return (
    payload.kind === "newItem" &&
    payload.track === "dialogueLines" &&
    film.characters.length === 0
  );
}

function payloadLabel(film: Film, payload: DragPayload): string {
  switch (payload.kind) {
    case "newScene":
      return t.scene;
    case "existingScene":
      return (
        film.scenes.find((scene) => scene.id === payload.sceneId)?.title ??
        t.scene
      );
    case "character":
      return (
        film.characters.find(
          (character) => character.id === payload.characterId,
        )?.name ?? t.character
      );
    case "newItem":
      return {
        dialogueLines: t.dialogueLine,
        sounds: t.sound,
        cameraMoves: t.cameraMove,
      }[payload.track];
    case "newFilmMusic":
      return t.filmMusic;
    case "existingItem":
    case "existingFilmMusic":
      return "";
  }
}

function useSegments(film: Film | undefined) {
  return useMemo(() => {
    if (!film) {
      return [];
    }
    try {
      return resolveSegments(film);
    } catch {
      return [];
    }
  }, [film]);
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

/** What Ctrl+C keeps: a Timeline item, or a whole Scene. */
type Clipboard =
  { kind: "item"; item: CopiedItem } | { kind: "scene"; scene: Scene };

function copySelection(
  film: Film,
  selection: Selection,
): Clipboard | undefined {
  const item = selectedItem(selection);
  if (item) {
    const copied = copyItem(film, item);
    return copied && { kind: "item", item: copied };
  }
  if (selection.kind !== "scene") {
    return undefined;
  }
  const scene = film.scenes.find(
    (candidate) => candidate.id === selection.sceneId,
  );
  return scene && { kind: "scene", scene };
}

/**
 * Ctrl+S saves the Film, also while typing. Ctrl+Z undoes, Ctrl+Y and Ctrl+Shift+Z redo; in a text
 * field they stay the field's own undo. Delete removes the selected Timeline item or Scene. Ctrl+D duplicates the selected item or Scene. Ctrl+C
 * copies it; Ctrl+V pastes an item into the selected Scene, or a Scene after the selected Scene
 * (at the end when none is selected). Escape returns to the Film settings.
 */
function useEditorShortcuts() {
  const select = useAppStore((state) => state.select);
  const itemActions = useItemActions();
  const sceneActions = useSceneActions();
  const latestActions = useRef({ item: itemActions, scene: sceneActions });
  latestActions.current = { item: itemActions, scene: sceneActions };
  const clipboard = useRef<Clipboard | undefined>(undefined);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const { selection, film, saveNow, undo, redo } = useAppStore.getState();
      const withModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (withModifier && key === "s") {
        event.preventDefault();
        void saveNow();
        return;
      }
      if (isTyping(event.target)) {
        return;
      }
      const item = selectedItem(selection);
      if (withModifier && (key === "y" || (key === "z" && event.shiftKey))) {
        event.preventDefault();
        redo();
      } else if (withModifier && key === "z") {
        event.preventDefault();
        undo();
      } else if (event.key === "Escape") {
        select({ kind: "film" });
      } else if (
        (event.key === "Delete" || event.key === "Backspace") &&
        item
      ) {
        event.preventDefault();
        latestActions.current.item.remove(item);
      } else if (event.key === "Delete" && selection.kind === "scene") {
        event.preventDefault();
        latestActions.current.scene.remove(selection.sceneId);
      } else if (withModifier && key === "d" && item) {
        event.preventDefault();
        latestActions.current.item.duplicate(item);
      } else if (withModifier && key === "d" && selection.kind === "scene") {
        event.preventDefault();
        latestActions.current.scene.duplicate(selection.sceneId);
      } else if (withModifier && key === "c" && film) {
        const copied = copySelection(film, selection);
        if (copied) {
          clipboard.current = copied;
          toast(copied.kind === "scene" ? t.sceneCopied : t.itemCopied);
        }
      } else if (withModifier && key === "v" && clipboard.current) {
        event.preventDefault();
        pasteClipboard(clipboard.current, selectedSceneId(selection));
      }
    };
    const pasteClipboard = (copied: Clipboard, sceneId: string | undefined) => {
      if (copied.kind === "scene") {
        latestActions.current.scene.paste(copied.scene, sceneId);
      } else {
        latestActions.current.item.paste(copied.item, sceneId);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [select]);
}

/**
 * Shows Timeline items at their snapped position while they are dragged. Dialogue lines may also move
 * up and down to another speaker's row; other items stay on their row.
 */
function snapToTimeline(pixelsPerSecond: number): Modifier {
  return ({ transform, active }) => {
    const payload = active?.data.current as DragPayload | undefined;
    const film = useAppStore.getState().film;
    if (payload?.kind === "existingFilmMusic" && film) {
      const item = filmMusicOf(film).find(
        (candidate) => candidate.id === payload.itemId,
      );
      const startSec = snappedFilmMusicStart(film, payload.itemId, {
        deltaSec: transform.x / pixelsPerSecond,
        pixelsPerSecond,
      });
      return item && startSec !== undefined
        ? {
            ...transform,
            x: (startSec - item.startSec) * pixelsPerSecond,
            y: 0,
          }
        : { ...transform, y: 0 };
    }
    if (payload?.kind !== "existingItem" || !film) {
      return transform;
    }
    const item = film.scenes
      .find((scene) => scene.id === payload.sceneId)
      ?.[payload.track].find((candidate) => candidate.id === payload.itemId);
    const startSec = snappedItemStart(film, payload, {
      deltaSec: transform.x / pixelsPerSecond,
      pixelsPerSecond,
    });
    const y = payload.track === "dialogueLines" ? transform.y : 0;
    if (!item || startSec === undefined) {
      return { ...transform, y };
    }
    return {
      ...transform,
      x: (startSec - item.startSec) * pixelsPerSecond,
      y,
    };
  };
}

/** A dragged Scene goes where the pointer is; other elements go where most of them overlap. */
const dropTargetDetection: CollisionDetection = (args) => {
  const payload = args.active.data.current as DragPayload | undefined;
  return payload?.kind === "existingScene"
    ? pointerWithin(args)
    : rectIntersection(args);
};

export function EditorView({ onOpenSettings }: { onOpenSettings: () => void }) {
  const film = useAppStore((state) => state.film);
  const settings = useAppStore((state) => state.settings);
  const editFilm = useAppStore((state) => state.editFilm);
  const select = useAppStore((state) => state.select);
  const requestCloseFilm = useAppStore((state) => state.requestCloseFilm);
  const ensureImageUrls = useAppStore((state) => state.ensureImageUrls);
  const loadInvokeModels = useAppStore((state) => state.loadInvokeModels);
  const [pixelsPerSecond, setPixelsPerSecond] = useState(
    DEFAULT_PIXELS_PER_SECOND,
  );
  const [activeLabel, setActiveLabel] = useState("");
  const [timelineHeight, setTimelineHeight] = useTimelineHeight();
  const [inspectorWidth, setInspectorWidth] = useInspectorWidth();
  const timelineBox = useRef<HTMLDivElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: DRAG_ACTIVATION_PX },
    }),
  );
  const segments = useSegments(film);
  const issues = useMemo(() => (film ? validateFilm(film) : []), [film]);
  const warnings = useInvokeSetupIssues(film);
  const stalePrompts = useMemo(
    () => segments.filter((resolved) => resolved.status === "stale"),
    [segments],
  );
  const notices = useMemo(() => (film ? filmNotices(film) : []), [film]);
  const warningCount = warnings.length + stalePrompts.length + notices.length;
  const modifiers = useMemo(
    () => [snapToTimeline(pixelsPerSecond)],
    [pixelsPerSecond],
  );
  const filmId = film?.id;
  const zoomTo = useCallback(
    (next: number) => {
      const zoom = clampZoom(next);
      setPixelsPerSecond(zoom);
      if (filmId) storeZoom(filmId, zoom);
    },
    [filmId],
  );

  const zoomToFit = useCallback(() => {
    const openedFilm = useAppStore.getState().film;
    const width = timelineBox.current?.clientWidth ?? 0;
    const fitted = openedFilm
      ? fitZoom(sceneAreaWidth(width), totalSceneSeconds(openedFilm))
      : undefined;
    if (fitted) setPixelsPerSecond(fitted);
  }, []);

  const fitAndScrollToStart = useCallback(() => {
    if (filmId) forgetZoom(filmId);
    zoomToFit();
    timelineBox.current
      ?.querySelector<HTMLElement>("[data-timeline-scroller]")
      ?.scrollTo({ left: 0, behavior: "smooth" });
  }, [filmId, zoomToFit]);

  useLayoutEffect(() => {
    if (!filmId) return;
    const remembered = storedZoom(filmId);
    if (remembered) {
      setPixelsPerSecond(remembered);
    } else {
      zoomToFit();
    }
  }, [filmId, zoomToFit]);
  useEditorShortcuts();

  useEffect(() => {
    const openedFilm = useAppStore.getState().film;
    if (filmId && openedFilm) {
      void ensureImageUrls(referencedImageIds(openedFilm));
    }
  }, [filmId, ensureImageUrls]);

  useEffect(() => {
    loadInvokeModels().catch(() => undefined);
  }, [loadInvokeModels, settings.invokeUrl, settings.invokeToken]);

  if (!film) {
    return null;
  }

  function handleDragStart(event: DragStartEvent) {
    if (film) {
      setActiveLabel(
        payloadLabel(film, event.active.data.current as DragPayload),
      );
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveLabel("");
    const payload = event.active.data.current as DragPayload | undefined;
    const target = event.over?.data.current as DropTarget | undefined;
    const current = useAppStore.getState().film;
    if (!payload || !target || !event.over || !current) {
      return;
    }
    const translated = event.active.rect.current.translated;
    const activator = event.activatorEvent;
    const pointerX =
      activator instanceof PointerEvent || activator instanceof MouseEvent
        ? activator.clientX + event.delta.x
        : (translated?.left ?? event.over.rect.left);
    const position = {
      atSec: translated
        ? (translated.left - event.over.rect.left) / pixelsPerSecond
        : 0,
      pointerSec: (pointerX - event.over.rect.left) / pixelsPerSecond,
      deltaSec: event.delta.x / pixelsPerSecond,
      pixelsPerSecond,
    };
    const newSceneTitle = withParams(t.sceneDefaultTitle, {
      number: current.scenes.length + 1,
    });
    const drop: Drop = { payload, target, position };
    const result = applyDrop(current, drop, newSceneTitle);
    if (result.film === current) {
      explainRefusedDrop(current, drop, newSceneTitle);
    }
    commitDrop(result);
  }

  /** Applies a drop; an unchanged Film is not an edit, so it adds no undo step. */
  function commitDrop(result: DropResult) {
    if (result.film !== useAppStore.getState().film) {
      editFilm(() => result.film);
    }
    if (result.selection) {
      select(result.selection);
    }
  }

  /**
   * Says why a new element did not land. A Dialogue Line needs a speaker: when the Film has no
   * Character yet, the toast offers to add a voice-only narrator or a Character, and place the line.
   */
  function explainRefusedDrop(film: Film, drop: Drop, newSceneTitle: string) {
    if (needsFirstCharacter(film, drop.payload)) {
      const placeWith = (speaker: Character) => () => {
        const latest = useAppStore.getState().film;
        if (latest) {
          commitDrop(
            applyDrop(addCharacter(latest, speaker), drop, newSceneTitle),
          );
        }
      };
      showNeedSpeakerToast({
        addNarrator: placeWith({
          ...createCharacter(t.narratorName),
          offScreen: true,
        }),
        addCharacter: placeWith(createCharacter(t.libraryNewCharacterName)),
      });
    } else if (isNewElement(drop.payload)) {
      toast.warning(t.timelineNoRoom);
    }
  }

  async function exportWorkflow() {
    if (!film) {
      return;
    }
    const pending = toast.loading(t.loading);
    try {
      await downloadFilmWorkflow(film, settings);
      if (warningCount > 0) {
        toast.warning(
          withParams(t.exportDoneWithWarnings, { count: warningCount }),
          { id: pending },
        );
      } else {
        toast.success(withParams(t.exportDone, { count: segments.length }), {
          id: pending,
        });
      }
    } catch (error) {
      toast.error(withParams(t.exportFailed, { error: describeError(error) }), {
        id: pending,
      });
    }
  }

  return (
    <DndContext
      sensors={sensors}
      modifiers={modifiers}
      collisionDetection={dropTargetDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveLabel("")}
    >
      <UnsavedChangesGuard />
      <div className="flex h-screen w-full flex-col">
        <header
          role="toolbar"
          aria-label={t.editorToolbar}
          className="flex h-12 shrink-0 items-center gap-1 overflow-x-auto border-b bg-background pr-3 [&>*]:shrink-0"
        >
          <div
            className={cn(
              LIBRARY_WIDTH_CLASS,
              "flex h-full items-center border-r px-3",
            )}
          >
            <BrandLink href={LANDING_PATH_FROM_APP} />
          </div>
          <IconButton
            className="ml-1.5"
            label={t.backToCatalog}
            onClick={() => void requestCloseFilm()}
          >
            <ArrowLeftIcon />
          </IconButton>
          <Input
            className="h-8 w-56 min-w-24 shrink! border-transparent bg-transparent font-semibold shadow-none hover:border-input focus-visible:border-ring dark:bg-transparent"
            value={film.title}
            aria-label={t.title}
            onChange={(event) =>
              editFilm((current) => ({ ...current, title: event.target.value }))
            }
          />
          <ToolbarDivider />
          <SaveControl />
          <ToolbarDivider />
          <HistoryButtons />
          <ToolbarDivider />
          <SelectionActions />
          <ToolbarDivider />
          <ZoomControls
            pixelsPerSecond={pixelsPerSecond}
            onZoom={zoomTo}
            onFit={fitAndScrollToStart}
          />
          <ToolbarDivider />
          <FilmDraftButton
            onOpenSettings={onOpenSettings}
            onDrafted={fitAndScrollToStart}
          />
          <Button
            variant="outline"
            size="sm"
            disabled={
              issues.length > 0 ||
              warnings.some(blocksExport) ||
              segments.length === 0
            }
            onClick={() => void exportWorkflow()}
          >
            <DownloadIcon /> {t.exportWorkflow}
          </Button>
          <FilmIssues
            film={film}
            errors={issues}
            warnings={warnings}
            stalePrompts={stalePrompts}
            notices={notices}
            onOpenSettings={onOpenSettings}
          />
          <div className="ml-auto flex items-center gap-1 pl-2">
            <ThemeToggle size="icon-sm" />
            <IconButton label={t.settingsTitle} onClick={onOpenSettings}>
              <SettingsIcon />
            </IconButton>
          </div>
        </header>
        <div className="flex min-h-0 flex-1">
          <Library />
          <main className="flex min-w-0 flex-1 flex-col">
            <div
              ref={timelineBox}
              className={cn(
                "flex min-h-0 flex-col",
                timelineHeight === undefined
                  ? "max-h-[60%] flex-none"
                  : "shrink-0",
              )}
              style={{ height: timelineHeight }}
            >
              <Timeline
                pixelsPerSecond={pixelsPerSecond}
                onZoom={zoomTo}
                segments={segments.map((resolved) => resolved.segment)}
              />
            </div>
            <TimelineSplitter
              timeline={timelineBox}
              onChange={setTimelineHeight}
            />
            <SegmentsPanel
              segments={segments}
              onOpenSettings={onOpenSettings}
            />
          </main>
          <InspectorSplitter
            width={inspectorWidth ?? DEFAULT_INSPECTOR_PX}
            onChange={setInspectorWidth}
          />
          <Inspector width={inspectorWidth ?? DEFAULT_INSPECTOR_PX} />
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {activeLabel && (
          <div className="rounded-md border bg-card px-3 py-2 text-sm shadow-lg">
            {activeLabel}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
