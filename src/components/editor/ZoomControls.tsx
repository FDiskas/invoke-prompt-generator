import { MoveHorizontalIcon, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import { IconButton } from "@/components/feedback/IconButton";
import { Slider } from "@/components/ui/slider";
import { translate as t } from "@/i18n/translate";
import { MAX_PIXELS_PER_SECOND, MIN_PIXELS_PER_SECOND } from "./timelineZoom";

const BUTTON_ZOOM_FACTOR = 1.5;
const SLIDER_STEP = 0.05;

interface ZoomControlsProps {
  pixelsPerSecond: number;
  onZoom: (pixelsPerSecond: number) => void;
  onFit: () => void;
}

/** Timeline zoom: out, a log-scale slider, in, and fit the Film to the width. */
export function ZoomControls({
  pixelsPerSecond,
  onZoom,
  onFit,
}: ZoomControlsProps) {
  return (
    <div role="group" aria-label={t.zoom} className="flex items-center gap-1">
      <IconButton
        label={t.zoomOut}
        onClick={() => onZoom(pixelsPerSecond / BUTTON_ZOOM_FACTOR)}
      >
        <ZoomOutIcon />
      </IconButton>
      <Slider
        className="w-24"
        aria-label={t.zoom}
        min={Math.log2(MIN_PIXELS_PER_SECOND)}
        max={Math.log2(MAX_PIXELS_PER_SECOND)}
        step={SLIDER_STEP}
        value={[Math.log2(pixelsPerSecond)]}
        onValueChange={([value]) => value !== undefined && onZoom(2 ** value)}
      />
      <IconButton
        label={t.zoomIn}
        onClick={() => onZoom(pixelsPerSecond * BUTTON_ZOOM_FACTOR)}
      >
        <ZoomInIcon />
      </IconButton>
      <IconButton label={t.zoomFit} onClick={onFit}>
        <MoveHorizontalIcon />
      </IconButton>
    </div>
  );
}
