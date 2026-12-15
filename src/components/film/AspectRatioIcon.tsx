import { type AspectRatio, ASPECT_RATIOS } from "@/domain/schema";
import type { Choice } from "@/components/form/fields";
import { translate as t } from "@/i18n/translate";

const ICON_BOX = 16;
const FRAME_MAX = 13;
/** Wider than 2:1 reads as ultrawide (21:9). */
const ULTRAWIDE_FROM = 2;

function sidesOf(ratio: AspectRatio): { width: number; height: number } {
  const [width = 1, height = 1] = ratio.split(":").map(Number);
  return { width, height };
}

/** A small frame drawn in the shape of the ratio: wide, tall or square. */
export function AspectRatioIcon({ ratio }: { ratio: AspectRatio }) {
  const { width, height } = sidesOf(ratio);
  const scale = FRAME_MAX / Math.max(width, height);
  const frameWidth = width * scale;
  const frameHeight = height * scale;
  return (
    <svg
      viewBox={`0 0 ${ICON_BOX} ${ICON_BOX}`}
      aria-hidden="true"
      className="size-4 shrink-0"
    >
      <rect
        x={(ICON_BOX - frameWidth) / 2}
        y={(ICON_BOX - frameHeight) / 2}
        width={frameWidth}
        height={frameHeight}
        rx={1.5}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      />
    </svg>
  );
}

function orientationOf(ratio: AspectRatio): string {
  const { width, height } = sidesOf(ratio);
  if (width === height) return t.aspectSquare;
  if (width < height) return t.aspectPortrait;
  return width / height > ULTRAWIDE_FROM
    ? t.aspectUltrawide
    : t.aspectLandscape;
}

export function aspectRatioChoices(): Choice<AspectRatio>[] {
  return ASPECT_RATIOS.map((ratio) => ({
    value: ratio,
    label: `${ratio} ${orientationOf(ratio)}`,
    icon: <AspectRatioIcon ratio={ratio} />,
  }));
}
