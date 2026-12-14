import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  type Modifier,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  ArrowLeftIcon,
  DownloadIcon,
  SettingsIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { IconButton } from "@/components/feedback/IconButton";
import { ThemeToggle } from "@/components/feedback/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { filmMusicOf } from "@/domain/filmMusic";
import { type CopiedItem, copyItem } from "@/domain/itemCopies";
import type { Film } from "@/domain/schema";
import { resolveSegments } from "@/domain/segmentPrompts";
import { validateFilm } from "@/domain/validation";
import { translate as t, withParams } from "@/i18n/translate";
import { downloadFilmWorkflow } from "@/services/workflowExport";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/state/appStore";
import { referencedImageIds } from "@/storage/catalogTransfer";
import {
  applyDrop,
  type DragPayload,
  type DropTarget,
  snappedFilmMusicStart,
  snappedItemStart,
} from "./dropRules";
import { selectedItem, selectedSceneId, useItemActions } from "./itemActions";
import { Inspector } from "./Inspector";
import { Library } from "./Library";
import { SegmentsPanel } from "./SegmentsPanel";
import {
  MAX_PIXELS_PER_SECOND,
  MIN_PIXELS_PER_SECOND,
  Timeline,
} from "./Timeline";
import { TimelineSplitter, useTimelineHeight } from "./TimelineSplitter";
import { FilmIssues } from "./FilmIssues";
import { useInvokeSetupIssues } from "./useInvokeSetupIssues";
import { blocksExport } from "@/invoke/invokeSetup";

const DRAG_ACTIVATION_PX = 5;
const DEFAULT_PIXELS_PER_SECOND = 16;
const BUTTON_ZOOM_FACTOR = 1.5;

function payloadLabel(film: Film, payload: DragPayload): string {
  switch (payload.kind) {
    case "newScene":
      return t.scene;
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

/**
 * Delete removes the selected Timeline item, Ctrl+D duplicates it, Ctrl+C and Ctrl+V copy it into
 * the selected Scene, and Escape returns to the Film settings.
 */
function useEditorShortcuts() {
  const select = useAppStore((state) => state.select);
  const actions = useItemActions();
  const latestActions = useRef(actions);
  latestActions.current = actions;
  const clipboard = useRef<CopiedItem | undefined>(undefined);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (isTyping(event.target)) {
        return;
      }
      const { selection, film } = useAppStore.getState();
      const item = selectedItem(selection);
      const withModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (event.key === "Escape") {
        select({ kind: "film" });
      } else if (
        (event.key === "Delete" || event.key === "Backspace") &&
        item
      ) {
        event.preventDefault();
        latestActions.current.remove(item);
      } else if (withModifier && key === "d" && item) {
        event.preventDefault();
        latestActions.current.duplicate(item);
      } else if (withModifier && key === "c" && item && film) {
        clipboard.current = copyItem(film, item);
        toast(t.itemCopied);
      } else if (withModifier && key === "v" && clipboard.current) {
        event.preventDefault();
        latestActions.current.paste(
          clipboard.current,
          selectedSceneId(selection),
        );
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

function clampZoom(pixelsPerSecond: number): number {
  return Math.min(
    MAX_PIXELS_PER_SECOND,
    Math.max(MIN_PIXELS_PER_SECOND, pixelsPerSecond),
  );
}

export function EditorView({ onOpenSettings }: { onOpenSettings: () => void }) {
  const film = useAppStore((state) => state.film);
  const settings = useAppStore((state) => state.settings);
  const editFilm = useAppStore((state) => state.editFilm);
  const select = useAppStore((state) => state.select);
  const closeFilm = useAppStore((state) => state.closeFilm);
  const ensureImageUrls = useAppStore((state) => state.ensureImageUrls);
  const loadInvokeModels = useAppStore((state) => state.loadInvokeModels);
  const [pixelsPerSecond, setPixelsPerSecond] = useState(
    DEFAULT_PIXELS_PER_SECOND,
  );
  const [activeLabel, setActiveLabel] = useState("");
  const [timelineHeight, setTimelineHeight] = useTimelineHeight();
  const timelineBox = useRef<HTMLDivElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: DRAG_ACTIVATION_PX },
    }),
  );
  const segments = useSegments(film);
  const issues = useMemo(() => (film ? validateFilm(film) : []), [film]);
  const warnings = useInvokeSetupIssues(film);
  const modifiers = useMemo(
    () => [snapToTimeline(pixelsPerSecond)],
    [pixelsPerSecond],
  );
  const zoomTo = useCallback(
    (next: number) => setPixelsPerSecond(clampZoom(next)),
    [],
  );
  const filmId = film?.id;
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
    const position = {
      atSec: translated
        ? (translated.left - event.over.rect.left) / pixelsPerSecond
        : 0,
      deltaSec: event.delta.x / pixelsPerSecond,
      pixelsPerSecond,
    };
    const newSceneTitle = withParams(t.sceneDefaultTitle, {
      number: current.scenes.length + 1,
    });
    const result = applyDrop(
      current,
      { payload, target, position },
      newSceneTitle,
    );
    if (
      result.film === current &&
      (payload.kind === "newItem" || payload.kind === "newFilmMusic")
    ) {
      toast.warning(t.timelineNoRoom);
    }
    editFilm(() => result.film);
    if (result.selection) {
      select(result.selection);
    }
  }

  async function exportWorkflow() {
    if (!film) {
      return;
    }
    const pending = toast.loading(t.loading);
    try {
      await downloadFilmWorkflow(film, settings);
      if (warnings.length > 0) {
        toast.warning(
          withParams(t.exportDoneWithWarnings, { count: warnings.length }),
          { id: pending },
        );
      } else {
        toast.success(withParams(t.exportDone, { count: segments.length }), {
          id: pending,
        });
      }
    } catch (error) {
      toast.error(withParams(t.exportFailed, { error: String(error) }), {
        id: pending,
      });
    }
  }

  return (
    <DndContext
      sensors={sensors}
      modifiers={modifiers}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveLabel("")}
    >
      <div className="flex h-screen w-full flex-col">
        <header className="flex items-center gap-2 border-b bg-background px-3 py-2">
          <IconButton
            label={t.backToCatalog}
            size="icon"
            onClick={() => void closeFilm()}
          >
            <ArrowLeftIcon />
          </IconButton>
          <Input
            className="max-w-xs font-semibold"
            value={film.title}
            aria-label={t.title}
            onChange={(event) =>
              editFilm((current) => ({ ...current, title: event.target.value }))
            }
          />
          <Separator orientation="vertical" className="mx-2 h-6" />
          <IconButton
            label={t.zoomOut}
            onClick={() => zoomTo(pixelsPerSecond / BUTTON_ZOOM_FACTOR)}
          >
            <ZoomOutIcon />
          </IconButton>
          <Slider
            className="w-32"
            aria-label={t.zoom}
            min={Math.log2(MIN_PIXELS_PER_SECOND)}
            max={Math.log2(MAX_PIXELS_PER_SECOND)}
            step={0.05}
            value={[Math.log2(pixelsPerSecond)]}
            onValueChange={([value]) =>
              value !== undefined && zoomTo(2 ** value)
            }
          />
          <IconButton
            label={t.zoomIn}
            onClick={() => zoomTo(pixelsPerSecond * BUTTON_ZOOM_FACTOR)}
          >
            <ZoomInIcon />
          </IconButton>
          <div className="relative ml-auto flex items-center gap-2">
            <FilmIssues
              film={film}
              errors={issues}
              warnings={warnings}
              segmentCount={segments.length}
              onOpenSettings={onOpenSettings}
            />
            <Button
              disabled={
                issues.length > 0 ||
                warnings.some(blocksExport) ||
                segments.length === 0
              }
              onClick={() => void exportWorkflow()}
            >
              <DownloadIcon /> {t.exportWorkflow}
            </Button>
            <ThemeToggle />
            <IconButton
              label={t.settingsTitle}
              size="icon"
              onClick={onOpenSettings}
            >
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
            <SegmentsPanel segments={segments} />
          </main>
          <Inspector />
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
