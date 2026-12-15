import { CheckIcon, RotateCcwIcon, SparklesIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { createPromptAssistant } from "@/assistant/promptAssistant";
import { askConfirm } from "@/components/feedback/confirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Film } from "@/domain/schema";
import {
  keepSegmentPrompt,
  type ResolvedSegment,
  type SegmentPromptStatus,
  segmentKey,
  withoutSegmentPrompt,
  withSegmentPrompt,
} from "@/domain/segmentPrompts";
import type { SegmentStart } from "@/domain/segmentation";
import { framesToSeconds } from "@/domain/timing";
import { translate as t, withParams } from "@/i18n/translate";
import { useAppStore } from "@/state/appStore";

function formatTime(frames: number): string {
  const seconds = framesToSeconds(frames);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;
}

const STATUS_STYLE: Record<SegmentPromptStatus, string> = {
  template: "bg-muted text-muted-foreground",
  current: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
  stale: "bg-amber-500/20 text-amber-700 dark:text-amber-300",
};

function startLabel(start: SegmentStart): string {
  return {
    text: t.segmentStartText,
    sceneImage: t.segmentStartSceneImage,
    previousSegment: t.segmentStartPrevious,
  }[start];
}

function statusLabel(status: SegmentPromptStatus): string {
  return {
    template: t.statusTemplate,
    current: t.statusCurrent,
    stale: t.statusStale,
  }[status];
}

/** Segments the Prompt Assistant should (re)write; user edits are included only with consent. */
async function segmentsToWrite(
  segments: readonly ResolvedSegment[],
): Promise<ResolvedSegment[]> {
  const pending = segments.filter((resolved) => resolved.status !== "current");
  const editedStale = pending.filter((resolved) => resolved.editedByUser);
  if (editedStale.length === 0) {
    return pending;
  }
  const overwrite = await askConfirm({
    title: t.segmentsOverwriteTitle,
    description: withParams(t.segmentsOverwriteEdited, {
      count: editedStale.length,
    }),
    confirmLabel: t.segmentsOverwrite,
    cancelLabel: t.segmentsKeepEdits,
  });
  return overwrite
    ? pending
    : pending.filter((resolved) => !resolved.editedByUser);
}

function SegmentRow({
  film,
  resolved,
}: {
  film: Film;
  resolved: ResolvedSegment;
}) {
  const editFilm = useAppStore((state) => state.editFilm);
  const { segment, status } = resolved;
  const scene = film.scenes[segment.sceneIndex];
  const startFrame = segment.filmStartFrame;

  return (
    <li className="flex flex-col gap-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold">#{segment.index + 1}</span>
        <span className="text-muted-foreground">{scene?.title}</span>
        <span>
          {formatTime(startFrame)}–{formatTime(startFrame + segment.frameCount)}
        </span>
        <span className="text-muted-foreground">
          {withParams(t.segmentsFrames, {
            generated: segment.generatedFrames,
            kept: segment.frameCount + segment.headOverlapFrames,
          })}
        </span>
        <span className="text-muted-foreground">
          {startLabel(segment.start)}
        </span>
        <Badge variant="outline" className={STATUS_STYLE[status]}>
          {statusLabel(status)}
        </Badge>
        {resolved.editedByUser && (
          <span className="text-muted-foreground">{t.segmentsEdited}</span>
        )}
        <span className="ml-auto flex gap-1">
          {status === "stale" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                editFilm((current) => ({
                  ...current,
                  segmentPrompts: keepSegmentPrompt(current, resolved),
                }))
              }
            >
              <CheckIcon /> {t.segmentsKeep}
            </Button>
          )}
          {status !== "template" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                editFilm((current) => ({
                  ...current,
                  segmentPrompts: withoutSegmentPrompt(
                    current,
                    segmentKey(segment),
                  ),
                }))
              }
            >
              <RotateCcwIcon /> {t.segmentsReset}
            </Button>
          )}
        </span>
      </div>
      <Textarea
        rows={4}
        value={resolved.prompt}
        onChange={(event) =>
          editFilm((current) => ({
            ...current,
            segmentPrompts: withSegmentPrompt(current, {
              ...segmentKey(segment),
              fingerprint: resolved.fingerprint,
              text: event.target.value,
              editedByUser: true,
            }),
          }))
        }
      />
    </li>
  );
}

export function SegmentsPanel({
  segments,
}: {
  segments: readonly ResolvedSegment[];
}) {
  const film = useAppStore((state) => state.film);
  const settings = useAppStore((state) => state.settings);
  const editFilm = useAppStore((state) => state.editFilm);
  const [busy, setBusy] = useState(false);
  if (!film) {
    return null;
  }
  const assistant = createPromptAssistant(settings);
  const pendingCount = segments.filter(
    (resolved) => resolved.status !== "current",
  ).length;

  async function writeWithAssistant() {
    if (!assistant || !film) {
      return;
    }
    const targets = await segmentsToWrite(segments);
    if (targets.length === 0) {
      return;
    }
    setBusy(true);
    try {
      const { written, declinedSegmentIndexes } =
        await assistant.writeSegmentPrompts(
        film.title,
        targets.map((resolved) => resolved.context),
      );
      editFilm((current) =>
        written.reduce((updated, { segmentIndex, prompt }) => {
          const target = targets.find(
            (resolved) => resolved.segment.index === segmentIndex,
          );
          if (!target) {
            return updated;
          }
          const segmentPrompts = withSegmentPrompt(updated, {
            ...segmentKey(target.segment),
            fingerprint: target.fingerprint,
            text: prompt,
            editedByUser: false,
          });
          return { ...updated, segmentPrompts };
        }, current),
      );
      toast.success(withParams(t.segmentsWritten, { count: written.length }));
      if (declinedSegmentIndexes.length > 0) {
        toast.warning(
          withParams(t.segmentsDeclined, {
            count: declinedSegmentIndexes.length,
          }),
        );
      }
    } catch (error) {
      toast.error(String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex min-h-40 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <h2 className="text-sm font-semibold">
          {withParams(t.segmentsTitle, { count: segments.length })}
        </h2>
        {pendingCount > 0 && (
          <span className="text-xs text-muted-foreground">
            {withParams(t.segmentsPending, { count: pendingCount })}
          </span>
        )}
        <div className="ml-auto">
          {assistant ? (
            <Button
              size="sm"
              disabled={busy || pendingCount === 0}
              onClick={() => void writeWithAssistant()}
            >
              <SparklesIcon /> {busy ? t.loading : t.segmentsWriteWithAi}
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">
              {t.segmentsNoAssistant}
            </span>
          )}
        </div>
      </div>
      <ul className="flex flex-col gap-2 overflow-y-auto p-4">
        {segments.length === 0 && (
          <li className="text-sm text-muted-foreground">{t.segmentsEmpty}</li>
        )}
        {segments.map((resolved) => (
          <SegmentRow
            key={resolved.segment.index}
            film={film}
            resolved={resolved}
          />
        ))}
      </ul>
    </section>
  );
}
