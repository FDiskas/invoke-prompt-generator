import { translate as t } from "@/i18n/translate";
import { cn } from "@/lib/utils";

interface PreviewBlock {
  start: number;
  span: number;
  tone: string;
}

interface PreviewTrack {
  label: string;
  blocks: PreviewBlock[];
}

/** Grid columns of the preview; block starts and spans are counted in these columns. */
const PREVIEW_COLUMNS = 12;

function previewTracks(): PreviewTrack[] {
  return [
    {
      label: t.landingTimelineScenes,
      blocks: [
        { start: 1, span: 5, tone: "bg-sky-500/80" },
        { start: 6, span: 7, tone: "bg-indigo-500/80" },
      ],
    },
    {
      label: t.landingTimelineCamera,
      blocks: [
        { start: 1, span: 3, tone: "bg-amber-500/70" },
        { start: 4, span: 4, tone: "bg-amber-500/50" },
        { start: 8, span: 5, tone: "bg-amber-500/70" },
      ],
    },
    {
      label: t.landingTimelineDialogue,
      blocks: [
        { start: 2, span: 3, tone: "bg-rose-500/70" },
        { start: 6, span: 2, tone: "bg-emerald-500/70" },
        { start: 9, span: 3, tone: "bg-rose-500/70" },
      ],
    },
    {
      label: t.landingTimelineSounds,
      blocks: [
        { start: 1, span: 8, tone: "bg-violet-500/50" },
        { start: 9, span: 4, tone: "bg-violet-500/70" },
      ],
    },
  ];
}

/** A decorative sketch of the editor's timeline for the hero. */
export function TimelinePreview() {
  return (
    <div aria-hidden className="rounded-xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="space-y-2.5">
        {previewTracks().map((track) => (
          <div key={track.label} className="flex items-center gap-3">
            <span className="w-20 shrink-0 text-muted-foreground text-xs">
              {track.label}
            </span>
            <div
              className="grid h-7 flex-1 gap-1 rounded-md bg-muted/60 p-1"
              style={{
                gridTemplateColumns: `repeat(${PREVIEW_COLUMNS}, minmax(0, 1fr))`,
              }}
            >
              {track.blocks.map((block) => (
                <span
                  key={block.start}
                  className={cn("rounded-sm", block.tone)}
                  style={{ gridColumn: `${block.start} / span ${block.span}` }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
