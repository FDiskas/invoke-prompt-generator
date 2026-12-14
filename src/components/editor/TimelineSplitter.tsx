import { type RefObject, useState } from "react";
import { translate as t } from "@/i18n/translate";
import { startPointerResize } from "./pointerResize";

const STORAGE_KEY = "editor.timelineHeight";
const MIN_TIMELINE_PX = 120;
const MIN_PANEL_PX = 120;
const KEYBOARD_STEP_PX = 24;

function storedHeight(): number | undefined {
  const value = Number(localStorage.getItem(STORAGE_KEY));
  return value > 0 ? value : undefined;
}

/**
 * Height of the Timeline above the Segments panel. Undefined fits the Timeline to its content;
 * a height the user sets is kept between visits.
 */
export function useTimelineHeight() {
  const [height, setHeight] = useState(storedHeight);
  const change = (next: number | undefined) => {
    setHeight(next);
    if (next === undefined) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, String(Math.round(next)));
    }
  };
  return [height, change] as const;
}

interface TimelineSplitterProps {
  /** The Timeline box whose height changes. */
  timeline: RefObject<HTMLDivElement | null>;
  onChange: (height: number | undefined) => void;
}

/** Bar between the Timeline and the Segments panel: drag or use the arrow keys to resize; double-click fits. */
export function TimelineSplitter({
  timeline,
  onChange,
}: TimelineSplitterProps) {
  const clamp = (height: number) => {
    const available = timeline.current?.parentElement?.clientHeight ?? height;
    return Math.min(
      Math.max(MIN_TIMELINE_PX, height),
      Math.max(MIN_TIMELINE_PX, available - MIN_PANEL_PX),
    );
  };
  const currentHeight = () => timeline.current?.offsetHeight ?? MIN_TIMELINE_PX;

  return (
    // biome-ignore lint/a11y/useSemanticElements: a focusable separator is the ARIA pattern for a resize bar
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={t.timelineResizeHeight}
      aria-valuenow={Math.round(currentHeight())}
      tabIndex={0}
      title={t.timelineResizeHeight}
      className="group relative z-10 h-2 shrink-0 cursor-row-resize border-t bg-background outline-none hover:bg-primary/20 focus-visible:bg-primary/30"
      onPointerDown={(event) =>
        startPointerResize(event, currentHeight(), {
          pixelsPerUnit: 1,
          axis: "y",
          onResize: (height) => onChange(clamp(height)),
        })
      }
      onDoubleClick={() => onChange(undefined)}
      onKeyDown={(event) => {
        const step = {
          ArrowUp: -KEYBOARD_STEP_PX,
          ArrowDown: KEYBOARD_STEP_PX,
        }[event.key];
        if (step) {
          event.preventDefault();
          onChange(clamp(currentHeight() + step));
        }
      }}
    >
      <span className="absolute top-1/2 left-1/2 h-1 w-10 -translate-1/2 rounded-full bg-border group-hover:bg-primary/60" />
    </div>
  );
}
