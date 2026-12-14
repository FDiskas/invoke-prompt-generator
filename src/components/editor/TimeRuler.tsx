const MIN_LABEL_SPACING_PX = 64;
const TICK_STEPS_SEC = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300] as const;
const MINOR_TICKS_PER_STEP = 5;
const TRAILING_SPACE_SEC = 30;

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const restText = Number.isInteger(rest)
    ? String(rest).padStart(2, "0")
    : rest.toFixed(1).padStart(4, "0");
  return `${minutes}:${restText}`;
}

function tickStep(pixelsPerSecond: number): number {
  return (
    TICK_STEPS_SEC.find(
      (step) => step * pixelsPerSecond >= MIN_LABEL_SPACING_PX,
    ) ??
    TICK_STEPS_SEC.at(-1) ??
    60
  );
}

interface TimeRulerProps {
  totalSec: number;
  pixelsPerSecond: number;
}

/** Time labels above the Timeline, spaced to stay readable at every zoom level. */
export function TimeRuler({ totalSec, pixelsPerSecond }: TimeRulerProps) {
  const step = tickStep(pixelsPerSecond);
  const minorStep = step / MINOR_TICKS_PER_STEP;
  const endSec = totalSec + TRAILING_SPACE_SEC;
  const minorCount = Math.floor(endSec / minorStep);

  return (
    <div
      className="relative h-7 shrink-0 border-b bg-background text-[10px] text-muted-foreground tabular-nums"
      style={{ width: endSec * pixelsPerSecond }}
    >
      {Array.from({ length: minorCount + 1 }, (_, index) => {
        const seconds = index * minorStep;
        const major = index % MINOR_TICKS_PER_STEP === 0;
        return (
          <div
            key={index}
            className={
              major
                ? "absolute bottom-0 h-3 border-l border-foreground/40"
                : "absolute bottom-0 h-1.5 border-l border-foreground/20"
            }
            style={{ left: seconds * pixelsPerSecond }}
          >
            {major && (
              <span className="absolute -top-3.5 left-1 whitespace-nowrap">
                {formatTime(seconds)}
              </span>
            )}
          </div>
        );
      })}
      {totalSec > 0 && (
        <div
          className="absolute top-0 bottom-0 border-l-2 border-primary"
          style={{ left: totalSec * pixelsPerSecond }}
        />
      )}
    </div>
  );
}
