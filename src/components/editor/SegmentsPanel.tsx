import {
  CheckIcon,
  PencilIcon,
  RotateCcwIcon,
  SparklesIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { type ComponentProps, useState } from "react";
import { toast } from "sonner";
import {
  createPromptAssistant,
  type DeclinedSegment,
} from "@/assistant/promptAssistant";
import { AiButtonLabel } from "@/components/feedback/AiButtonLabel";
import { askConfirm } from "@/components/feedback/confirmDialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CHANGE_MARK_CLASS,
  HighlightedTextarea,
} from "@/components/form/HighlightedTextarea";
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
import { cn } from "@/lib/utils";
import { describeError } from "@/services/errorMessage";
import { useAppStore } from "@/state/appStore";

function formatTime(frames: number): string {
  const seconds = framesToSeconds(frames);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds % 60).toFixed(1).padStart(4, "0")}`;
}

const STATUS_BADGE: Record<
  SegmentPromptStatus,
  ComponentProps<typeof Badge>["variant"]
> = {
  template: "secondary",
  current: "default",
  stale: "warning",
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

interface SegmentRowProps {
  film: Film;
  resolved: ResolvedSegment;
  /** The prompt of the segment before; its words are not highlighted. */
  previousPrompt: string | undefined;
}

function SegmentRow({ film, resolved, previousPrompt }: SegmentRowProps) {
  const editFilm = useAppStore((state) => state.editFilm);
  const { segment, status } = resolved;
  const scene = film.scenes[segment.sceneIndex];
  const startFrame = segment.filmStartFrame;

  return (
    <li
      className={cn(
        "flex flex-col gap-2 rounded-md border p-3",
        status === "stale" && "border-l-4 border-l-warning",
      )}
    >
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
        {status === "stale" ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="warning" tabIndex={0}>
                <TriangleAlertIcon />
                {statusLabel(status)}
              </Badge>
            </TooltipTrigger>
            <TooltipContent className="max-w-72">
              {t.segmentsStaleHint}
            </TooltipContent>
          </Tooltip>
        ) : (
          <Badge variant={STATUS_BADGE[status]}>{statusLabel(status)}</Badge>
        )}
        {resolved.editedByUser && (
          <Badge variant="outline">
            <PencilIcon />
            {t.segmentsEdited}
          </Badge>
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
      <HighlightedTextarea
        value={resolved.prompt}
        compareWith={previousPrompt}
        onChange={(text) =>
          editFilm((current) => ({
            ...current,
            segmentPrompts: withSegmentPrompt(current, {
              ...segmentKey(segment),
              fingerprint: resolved.fingerprint,
              text,
              editedByUser: true,
            }),
          }))
        }
      />
    </li>
  );
}

/** Enough of a refusal to read why, short enough for a toast. */
const MAX_REASON_LENGTH = 300;

function declinedReason({ answer }: DeclinedSegment): string {
  const reason = answer.trim();
  if (!reason) {
    return t.segmentsDeclinedNoAnswer;
  }
  return reason.length > MAX_REASON_LENGTH
    ? `${reason.slice(0, MAX_REASON_LENGTH)}…`
    : reason;
}

/** What the AI answered for each Segment it did not write. */
function DeclinedReasons({ declined }: { declined: DeclinedSegment[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {declined.map((item) => (
        <li key={item.segmentIndex}>
          <span className="font-semibold">#{item.segmentIndex + 1}:</span>{" "}
          {declinedReason(item)}
        </li>
      ))}
    </ul>
  );
}

interface SegmentsPanelProps {
  segments: readonly ResolvedSegment[];
  onOpenSettings: () => void;
}

/** "Segments" with the number as a badge. */
function SegmentCount({ count }: { count: number }) {
  return (
    <span className="flex items-center gap-1.5 text-sm font-semibold">
      {t.segmentsHeading}
      <Badge variant="secondary">{count}</Badge>
    </span>
  );
}

export function SegmentsPanel({
  segments,
  onOpenSettings,
}: SegmentsPanelProps) {
  const film = useAppStore((state) => state.film);
  const settings = useAppStore((state) => state.settings);
  const editFilm = useAppStore((state) => state.editFilm);
  const [busy, setBusy] = useState(false);
  const [showChanges, setShowChanges] = useState(true);
  if (!film) {
    return null;
  }
  const staleSegments = segments.filter(
    (resolved) => resolved.status === "stale",
  );

  function changeAllStale(
    change: (film: Film, resolved: ResolvedSegment) => Film["segmentPrompts"],
  ) {
    editFilm((current) =>
      staleSegments.reduce(
        (updated, resolved) => ({
          ...updated,
          segmentPrompts: change(updated, resolved),
        }),
        current,
      ),
    );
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
      const { written, declined } = await assistant.writeSegmentPrompts(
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
      if (declined.length > 0) {
        toast.warning(
          withParams(t.segmentsDeclined, { count: declined.length }),
          {
            description: <DeclinedReasons declined={declined} />,
            duration: Number.POSITIVE_INFINITY,
            closeButton: true,
          },
        );
      }
    } catch (error) {
      toast.error(describeError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex min-h-40 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-2">
        <h2>
          <SegmentCount count={segments.length} />
        </h2>
        {pendingCount > 0 && (
          <span className="text-xs text-muted-foreground">
            {withParams(t.segmentsPending, { count: pendingCount })}
          </span>
        )}
        {segments.length > 1 && (
          <div className="flex items-center gap-2">
            <Switch
              id="segments-show-changes"
              checked={showChanges}
              onCheckedChange={setShowChanges}
            />
            <Label htmlFor="segments-show-changes" className="text-xs">
              <mark className={cn(CHANGE_MARK_CLASS, "text-inherit")}>
                {t.segmentsShowChanges}
              </mark>
            </Label>
          </div>
        )}
        <div className="ml-auto">
          {assistant ? (
            <Button
              size="sm"
              disabled={busy || pendingCount === 0}
              aria-busy={busy}
              onClick={() => void writeWithAssistant()}
            >
              <AiButtonLabel busy={busy} label={t.segmentsWriteWithAi} />
            </Button>
          ) : (
            settings.assistantProvider !== "none" && (
              <Button size="sm" variant="outline" onClick={onOpenSettings}>
                <SparklesIcon /> {t.segmentsSetUpAi}
              </Button>
            )
          )}
        </div>
      </div>
      <ul className="flex flex-col gap-2 overflow-y-auto p-4">
        {staleSegments.length > 0 && (
          <li>
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>
                {withParams(t.segmentsStaleTitle(staleSegments.length), {
                  count: staleSegments.length,
                })}
              </AlertTitle>
              <AlertDescription>
                {t.segmentsStaleSummary}
                <div className="mt-1 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => changeAllStale(keepSegmentPrompt)}
                  >
                    <CheckIcon /> {t.segmentsKeepAll}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      changeAllStale((current, resolved) =>
                        withoutSegmentPrompt(
                          current,
                          segmentKey(resolved.segment),
                        ),
                      )
                    }
                  >
                    <RotateCcwIcon /> {t.segmentsResetAll}
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          </li>
        )}
        {segments.length === 0 && (
          <li className="text-sm text-muted-foreground">{t.segmentsEmpty}</li>
        )}
        {segments.map((resolved, index) => (
          <SegmentRow
            key={resolved.segment.index}
            film={film}
            resolved={resolved}
            previousPrompt={
              showChanges ? segments[index - 1]?.prompt : undefined
            }
          />
        ))}
      </ul>
    </section>
  );
}
