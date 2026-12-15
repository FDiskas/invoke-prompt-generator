import type { RgbaImage } from "./png";

type Rgb = readonly [red: number, green: number, blue: number];
type Point = readonly [x: number, y: number];

/** A filled shape in the 32×32 icon grid; `covers` says whether a point lies inside it. */
interface IconShape {
  color: Rgb;
  covers(point: Point): boolean;
}

const ICON_GRID = 32;
/** Samples per pixel side; 4 gives 16 samples, enough for smooth edges. */
const SUPERSAMPLING = 4;
const ROSE: Rgb = [225, 29, 72];
const WHITE: Rgb = [255, 255, 255];
export const ICON_BACKGROUND: Rgb = [10, 10, 10];
export const ICON_BACKGROUND_HEX = "#0a0a0a";

function roundedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  return ([px, py]: Point): boolean => {
    const nearestX = Math.min(Math.max(px, x + radius), x + width - radius);
    const nearestY = Math.min(Math.max(py, y + radius), y + height - radius);
    return (px - nearestX) ** 2 + (py - nearestY) ** 2 <= radius ** 2;
  };
}

function polygon(corners: readonly Point[]) {
  return ([px, py]: Point): boolean => {
    let inside = false;
    corners.forEach(([x1, y1], index) => {
      const [x2, y2] = corners[
        (index + corners.length - 1) % corners.length
      ] ?? [x1, y1];
      if (
        y1 > py !== y2 > py &&
        px < ((x2 - x1) * (py - y1)) / (y2 - y1) + x1
      ) {
        inside = !inside;
      }
    });
    return inside;
  };
}

function thickLine([x1, y1]: Point, [x2, y2]: Point, width: number) {
  return ([px, py]: Point): boolean => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const along = Math.min(
      1,
      Math.max(0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)),
    );
    return (
      Math.hypot(px - (x1 + along * dx), py - (y1 + along * dy)) <= width / 2
    );
  };
}

/** The clapperboard of src/favicon.svg, shape by shape, in its 32×32 viewBox. */
const CLAPPERBOARD: readonly IconShape[] = [
  { color: ROSE, covers: roundedRect(3, 12, 26, 17, 3) },
  {
    color: ROSE,
    covers: polygon([
      [2.6, 7.3],
      [26.4, 2.6],
      [27.4, 7.5],
      [3.6, 12.2],
    ]),
  },
  { color: WHITE, covers: thickLine([8.5, 6], [11.1, 10.6], 2) },
  { color: WHITE, covers: thickLine([14.9, 4.7], [17.5, 9.3], 2) },
  { color: WHITE, covers: thickLine([20.7, 3.4], [23.3, 8], 2) },
  {
    color: WHITE,
    covers: polygon([
      [13, 16.5],
      [13, 24.9],
      [20.2, 20.7],
    ]),
  },
];

export interface IconOptions {
  size: number;
  /** Share of the side the clapperboard fills; maskable icons keep it inside the 80% safe zone. */
  contentScale: number;
}

function colorAt(gridPoint: Point): Rgb {
  let color = ICON_BACKGROUND;
  for (const shape of CLAPPERBOARD) {
    if (shape.covers(gridPoint)) {
      color = shape.color;
    }
  }
  return color;
}

/** Draws the app icon on an opaque dark square, as install prompts and home screens expect. */
export function renderAppIcon({ size, contentScale }: IconOptions): RgbaImage {
  const pixels = new Uint8Array(size * size * 4);
  const gridUnitsPerPixel = ICON_GRID / (size * contentScale);
  const margin = (size * (1 - contentScale)) / 2;
  const samples = SUPERSAMPLING * SUPERSAMPLING;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let sample = 0; sample < samples; sample++) {
        const sampleX = x + ((sample % SUPERSAMPLING) + 0.5) / SUPERSAMPLING;
        const sampleY =
          y + (Math.floor(sample / SUPERSAMPLING) + 0.5) / SUPERSAMPLING;
        const color = colorAt([
          (sampleX - margin) * gridUnitsPerPixel,
          (sampleY - margin) * gridUnitsPerPixel,
        ]);
        color.forEach((channel, index) => {
          sum[index] = (sum[index] ?? 0) + channel;
        });
      }
      const offset = (y * size + x) * 4;
      pixels.set(
        [...sum.map((channel) => Math.round(channel / samples)), 255],
        offset,
      );
    }
  }
  return { width: size, height: size, pixels };
}
