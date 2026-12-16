import type { KeyboardEvent, PointerEvent } from "react";
import { translate as t } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import {
  type DemoBlock,
  type DemoRow,
  type DemoRowKind,
  type DemoTimeline,
  isPlayingAt,
} from "./demoTimeline";

/** Geometry in SVG user units; the SVG scales to the width of its box. */
const VIEW_WIDTH = 640;
const LABEL_WIDTH = 86;
const RIGHT_PADDING = 10;
const TRACK_WIDTH = VIEW_WIDTH - LABEL_WIDTH - RIGHT_PADDING;
const RULER_HEIGHT = 22;
const LANE_HEIGHT = 22;
const ROW_GAP = 5;
const BLOCK_GAP = 1.5;
const LABEL_PADDING = 5;
const MAJOR_TICK_SEC = 5;
const KEYBOARD_STEP_SEC = 1;
const PLAYHEAD_HANDLE_WIDTH = 10;

/** Colors of the editor Timeline (Timeline.tsx), idle and while the playhead is on the block. */
interface RowLook {
  idle: string;
  active: string;
  dot: string;
  text: string;
}

const ROW_LOOKS: Record<DemoRowKind, RowLook> = {
  scenes: {
    idle: "fill-foreground/5 stroke-foreground/30",
    active: "fill-foreground/15 stroke-foreground",
    dot: "bg-foreground/60",
    text: "fill-foreground",
  },
  camera: {
    idle: "fill-sky-500/10 stroke-sky-500/50",
    active: "fill-sky-500/35 stroke-sky-500",
    dot: "bg-sky-500",
    text: "fill-sky-950 dark:fill-sky-100",
  },
  dialogue: {
    idle: "fill-amber-500/10 stroke-amber-500/50",
    active: "fill-amber-500/35 stroke-amber-500",
    dot: "bg-amber-500",
    text: "fill-amber-950 dark:fill-amber-100",
  },
  sounds: {
    idle: "fill-emerald-500/10 stroke-emerald-500/50",
    active: "fill-emerald-500/35 stroke-emerald-500",
    dot: "bg-emerald-500",
    text: "fill-emerald-950 dark:fill-emerald-100",
  },
  music: {
    idle: "fill-violet-500/10 stroke-violet-500/50",
    active: "fill-violet-500/35 stroke-violet-500",
    dot: "bg-violet-500",
    text: "fill-violet-950 dark:fill-violet-100",
  },
};

export function rowDotClass(kind: DemoRowKind): string {
  return ROW_LOOKS[kind].dot;
}

/** "0:07.5": minutes, seconds and tenths. */
export function formatClock(seconds: number): string {
  const tenths = Math.floor(Math.max(0, seconds) * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, "0");
  return `${minutes}:${rest}`;
}

interface Layout {
  durationSec: number;
  xAt(sec: number): number;
}

function layoutFor(durationSec: number): Layout {
  return {
    durationSec,
    xAt: (sec) => LABEL_WIDTH + (sec / durationSec) * TRACK_WIDTH,
  };
}

function rowTops(rows: readonly DemoRow[]): number[] {
  let top = RULER_HEIGHT + ROW_GAP;
  return rows.map((row) => {
    const rowTop = top;
    top += row.laneCount * LANE_HEIGHT + ROW_GAP;
    return rowTop;
  });
}

function Ruler({ layout }: { layout: Layout }) {
  const seconds = Array.from(
    { length: Math.floor(layout.durationSec) + 1 },
    (_, sec) => sec,
  );
  return (
    <g className="fill-muted-foreground stroke-muted-foreground/40">
      {seconds.map((sec) => {
        const isMajor = sec % MAJOR_TICK_SEC === 0;
        const x = layout.xAt(sec);
        return (
          <g key={sec}>
            <line
              x1={x}
              x2={x}
              y1={isMajor ? 8 : RULER_HEIGHT - 5}
              y2={RULER_HEIGHT}
            />
            {isMajor && (
              <text
                x={x + 3}
                y={12}
                className="stroke-none text-[9px] tabular-nums"
              >
                {formatClock(sec).replace(/\.0$/, "")}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

interface BlockProps {
  block: DemoBlock;
  kind: DemoRowKind;
  top: number;
  layout: Layout;
  isActive: boolean;
}

/** A nested <svg> clips the label to its block, with no clipPath ids to keep in sync. */
function Block({ block, kind, top, layout, isActive }: BlockProps) {
  const look = ROW_LOOKS[kind];
  const x = layout.xAt(block.startSec) + BLOCK_GAP / 2;
  const width = Math.max(1, layout.xAt(block.endSec) - x - BLOCK_GAP / 2);
  const height = LANE_HEIGHT - BLOCK_GAP * 2;
  return (
    <svg
      x={x}
      y={top + block.lane * LANE_HEIGHT + BLOCK_GAP}
      width={width}
      height={height}
    >
      <title>{block.label}</title>
      <rect
        x={0.5}
        y={0.5}
        width={width - 1}
        height={height - 1}
        rx={3}
        strokeDasharray={block.voiceover ? "3 2" : undefined}
        className={cn(
          "transition-[fill,stroke] duration-200",
          isActive ? look.active : look.idle,
        )}
      />
      <text
        x={LABEL_PADDING}
        y={height / 2}
        dominantBaseline="central"
        className={cn(
          "text-[9.5px] transition-opacity duration-200",
          look.text,
          isActive ? "font-medium opacity-100" : "opacity-70",
        )}
      >
        {block.label}
      </text>
    </svg>
  );
}

function Playhead({ x, bottom }: { x: number; bottom: number }) {
  return (
    <g className="pointer-events-none">
      <line
        x1={x}
        x2={x}
        y1={2}
        y2={bottom}
        strokeWidth={1.5}
        className="stroke-primary"
      />
      <rect
        x={x - PLAYHEAD_HANDLE_WIDTH / 2}
        y={2}
        width={PLAYHEAD_HANDLE_WIDTH}
        height={12}
        rx={2.5}
        className="fill-primary"
      />
    </g>
  );
}

export interface DemoTimelineViewProps {
  timeline: DemoTimeline;
  currentSec: number;
  onSeek(sec: number): void;
  onTogglePlay(): void;
}

/**
 * A read-only drawing of the editor Timeline with a playhead. Pressing or dragging anywhere
 * on it moves the playhead; it is also a keyboard slider (arrows, Home, End, Space).
 */
export function DemoTimelineView({
  timeline,
  currentSec,
  onSeek,
  onTogglePlay,
}: DemoTimelineViewProps) {
  const layout = layoutFor(timeline.durationSec);
  const tops = rowTops(timeline.rows);
  const lastRow = timeline.rows.at(-1);
  const height =
    (tops.at(-1) ?? RULER_HEIGHT) +
    (lastRow ? lastRow.laneCount * LANE_HEIGHT : 0) +
    ROW_GAP;

  const secondsAtPointer = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const viewX = ((event.clientX - box.left) / box.width) * VIEW_WIDTH;
    return ((viewX - LABEL_WIDTH) / TRACK_WIDTH) * timeline.durationSec;
  };
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    onSeek(secondsAtPointer(event));
  };
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      onSeek(secondsAtPointer(event));
    }
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keyTargets: Record<string, number> = {
      ArrowLeft: currentSec - KEYBOARD_STEP_SEC,
      ArrowRight: currentSec + KEYBOARD_STEP_SEC,
      Home: 0,
      End: timeline.durationSec,
    };
    if (event.key === " ") {
      event.preventDefault();
      onTogglePlay();
    } else if (event.key in keyTargets) {
      event.preventDefault();
      onSeek(keyTargets[event.key] ?? currentSec);
    }
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={t.landingDemoTimelineLabel}
      aria-valuemin={0}
      aria-valuemax={timeline.durationSec}
      aria-valuenow={Math.round(currentSec * 10) / 10}
      aria-valuetext={formatClock(currentSec)}
      className="cursor-ew-resize touch-none rounded-md select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onKeyDown={handleKeyDown}
    >
      <svg
        viewBox={`0 0 ${VIEW_WIDTH} ${height}`}
        aria-hidden
        className="block h-auto w-full"
      >
      <Ruler layout={layout} />
      {timeline.rows.map((row, rowIndex) => {
        const top = tops[rowIndex] ?? 0;
        const isRowActive = row.blocks.some((block) =>
          isPlayingAt(block, currentSec),
        );
        return (
          <g key={`${row.kind}-${row.label}`}>
            <rect
              x={LABEL_WIDTH}
              y={top}
              width={TRACK_WIDTH}
              height={row.laneCount * LANE_HEIGHT}
              rx={4}
              className="fill-muted/60"
            />
            <text
              x={0}
              y={top + LANE_HEIGHT / 2}
              dominantBaseline="central"
              className={cn(
                "text-[10px] transition-colors duration-200",
                isRowActive
                  ? "fill-foreground font-medium"
                  : "fill-muted-foreground",
              )}
            >
              {row.label}
            </text>
            {row.blocks.map((block) => (
              <Block
                key={block.id}
                block={block}
                kind={row.kind}
                top={top}
                layout={layout}
                isActive={isPlayingAt(block, currentSec)}
              />
            ))}
          </g>
        );
      })}
      <Playhead x={layout.xAt(currentSec)} bottom={height - ROW_GAP} />
      </svg>
    </div>
  );
}
