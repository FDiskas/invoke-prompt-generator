import { translate as t } from "@/i18n/translate";
import { startPointerResize } from "./pointerResize";
import { useStoredSize } from "./useStoredSize";

const STORAGE_KEY = "editor.inspectorWidth";
export const DEFAULT_INSPECTOR_PX = 320;
const MIN_INSPECTOR_PX = 280;
/** The Inspector may take at most this share of the window, so the Timeline stays usable. */
const MAX_WINDOW_SHARE = 0.6;
const KEYBOARD_STEP_PX = 24;
/** Moving the pointer left makes the Inspector wider. */
const LEFTWARD = -1;

/** Width of the Inspector at the right; a width the user sets is kept between visits. */
export function useInspectorWidth() {
  return useStoredSize(STORAGE_KEY);
}

function clampWidth(width: number): number {
  const widest = Math.max(
    MIN_INSPECTOR_PX,
    window.innerWidth * MAX_WINDOW_SHARE,
  );
  return Math.min(Math.max(MIN_INSPECTOR_PX, width), widest);
}

interface InspectorSplitterProps {
  width: number;
  onChange: (width: number | undefined) => void;
}

/** Bar at the left edge of the Inspector: drag or use the arrow keys to resize; double-click resets. */
export function InspectorSplitter({ width, onChange }: InspectorSplitterProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a focusable separator is the ARIA pattern for a resize bar
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t.inspectorResizeWidth}
      aria-valuenow={Math.round(width)}
      aria-valuemin={MIN_INSPECTOR_PX}
      tabIndex={0}
      title={t.inspectorResizeWidth}
      className="group relative z-10 w-2 shrink-0 cursor-col-resize border-l bg-background outline-none hover:bg-primary/20 focus-visible:bg-primary/30"
      onPointerDown={(event) =>
        startPointerResize(event, width, {
          pixelsPerUnit: LEFTWARD,
          onResize: (next) => onChange(clampWidth(next)),
        })
      }
      onDoubleClick={() => onChange(undefined)}
      onKeyDown={(event) => {
        const step = {
          ArrowLeft: KEYBOARD_STEP_PX,
          ArrowRight: -KEYBOARD_STEP_PX,
        }[event.key];
        if (step) {
          event.preventDefault();
          onChange(clampWidth(width + step));
        }
      }}
    >
      <span className="absolute top-1/2 left-1/2 h-10 w-1 -translate-1/2 rounded-full bg-border group-hover:bg-primary/60" />
    </div>
  );
}
