import type { RgbaImage } from "@/pwa/png";

/** Social preview size Open Graph and Twitter expect for a large card. */
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_IMAGE_PATH = "og-image.png";

type Rgb = readonly [red: number, green: number, blue: number];

const BACKGROUND_TOP: Rgb = [10, 12, 20];
const BACKGROUND_BOTTOM: Rgb = [28, 22, 48];
const WHITE: Rgb = [255, 255, 255];
const MUTED: Rgb = [203, 213, 225];
const FAINT: Rgb = [148, 163, 184];
const AMBER: Rgb = [245, 166, 35];
const DARK_TEXT: Rgb = [20, 16, 8];
const TRACK_BACKGROUND: Rgb = [35, 36, 54];

interface Track {
  label: string;
  color: Rgb;
  clips: readonly number[];
}

const TRACKS: readonly Track[] = [
  { label: "SCENES", color: AMBER, clips: [190, 260, 150] },
  { label: "DIALOGUE", color: [56, 189, 248], clips: [190, 260, 150] },
  { label: "SOUND", color: [167, 139, 250], clips: [190, 260, 150] },
  { label: "CAMERA", color: [52, 211, 153], clips: [190, 260, 150] },
];

/*
 * 22x22 glyphs with 2-bit alpha for the characters the preview text uses,
 * rasterized from DejaVu Sans Bold so the build can draw the text with no
 * font file and no image file in git, the same way the PWA icons are
 * drawn (src/pwa/appIcon.ts).
 */
const GLYPH_CHARS = " -.3ABCDEFGHILMNOPRSUabcdefhiklmnorstuvwxy";
const GLYPH_WIDTHS: readonly number[] = [7, 8, 8, 14, 15, 15, 15, 17, 14, 14, 16, 17, 7, 13, 20, 17, 17, 15, 15, 14, 16, 14, 14, 12, 14, 14, 9, 14, 7, 13, 7, 21, 14, 14, 10, 12, 10, 14, 13, 18, 13, 13];
const GLYPH_CELL = 22;
const GLYPH_BYTES = (GLYPH_CELL * GLYPH_CELL) / 4;
const GLYPHS = Buffer.from(
  [
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAD/9AAAAA//QAAAAP/0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAAD+AAAAAA/gAAAAAP",
  "4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAa/oAAAAP//0AAACQL+",
  "AAAAAA/wAAAAAP4AAAAAL9AAAAD/5AAAAA//gAAAAAL+AAAAAAv0AAAAAH9AAAAAC/QAACkC/wAA",
  "Av//0AAABv+QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAL/AAAAAD",
  "/4AAAAB//AAAAAv/0AAAAP7+AAAAH9vwAAAD/H9AAAB/g/gAAAv0L8AAAP8B/QAAH///4AAC////",
  "AAA/gAP0AAf0AD/AAL8AAv0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "D//5AAAA///0AAAP4H/AAAD+Av0AAA/gL9AAAP4H/AAAD//+AAAA///0AAAP4C/QAAD+AP4AAA/g",
  "D+AAAP4A/gAAD+Av0AAA///4AAAP//kAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAb/kAAAB///QAAB/0BkAAA/wAAAAAf0AAAAAL8AAAAAD/AAAAAA/wAAAAAP8AAAAAC",
  "/AAAAAAf0AAAAAD/AAAAAAf9AZAAAB///QAAABv+QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAP/+kAAAD///gAAA/gb+AAAP4Av4AAD+AD/AAA/gAv0AAP4AH9AAD+AB/g",
  "AA/gAf0AAP4AL9AAD+AD/AAA/gC/gAAP4G/gAAD///gAAA//6QAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAD///AAAA///wAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD//+",
  "AAAA///gAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA///0AAAP//9AAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA///wAAAP//8AAAD+AAAAAA/gAAAAAP4AAAAAD+",
  "AAAAAA///gAAAP//4AAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG/6QAAAf//9AAAf9AWQAAP8AAAAA",
  "H9AAAAAC/AAAAAA/wAAAAAP8A//AAD/AP/wAAvwAL8AAH9AC/AAA/wAvwAAH/QL8AAAf///AAAAb",
  "/pAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+AD/AAA/gA/wAAP4AP8",
  "AAD+AD/AAA/gA/wAAP4AP8AAD////AAA////wAAP4AP8AAD+AD/AAA/gA/wAAP4AP8AAD+AD/AAA",
  "/gA/wAAP4AP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/gAAAAAP4A",
  "AAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAA",
  "AA/gAAAAAP4AAAAAD+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP",
  "4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AA",
  "AAAA/gAAAAAP4AAAAAD///QAAA///0AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAD/gAP/AA/9AH/wAP/gC/8AD/8B//AA/vQvvwAP38P78AD9vX2/AA/T78vwAP0v+L8AD9",
  "H/S/AA/Q/gvwAP0H0L8AD9AAC/AA/QAAvwAP0AAL8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAA/0AvwAAP+AL8AAD/0C/AAA/+AvwAAP/0L8AAD+/C/AAA/b0vwAAP1/L8AA",
  "D9L2/AAA/Q/vwAAP0L/8AAD9A//AAA/QL/wAAP0A/8AAD9AL/AAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAK/oAAAAf//0AAAf5G/QAAP4AL8AAL9AB/gAC/AAP4AA/wAD/",
  "AAP8AA/wAD/AAP8AAvwAD+AAL9AB/gAA/gAvwAAH+Rv0AAAf//0AAAAr+gAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//5AAAA///4AAAP4H/QAAD+Af4AAA/gD+AAAP4A",
  "/gAAD+Af4AAA/gf9AAAP//+AAAD//5AAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//+QAAAP//9AAAD+B/wAAA/gL8AAAP",
  "4C/AAAD+AvwAAA/gf0AAAP//0AAAD//9AAAA/gv0AAAP4D/AAAD+Av0AAA/gD/AAAP4Av0AAD+AH",
  "+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABv+oAAAB///AAAA/gHwAA",
  "AfwAIAAAL8AAAAAB/kAAAAAP/6QAAAB//+AAAAC//4AAAAAb/AAAAAA/wAABQAL4AAAfQH+AAAH/",
  "/+AAAAa/5AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+AH9AAA/gB/",
  "QAAP4Af0AAD+AH9AAA/gB/QAAP4Af0AAD+AH9AAA/gB/QAAP4Af0AAD+AH9AAA/gB/QAAP8AvwAA",
  "B/gf4AAAL//4AAAAb/kAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAf/5AAAAH//8AAAAAB/gAAAAAL4AAABv//AAAB///wAAA/kL8A",
  "AAP0D/AAAD+C/wAAAv/78AAABvi/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAf0AAAAAH9AAAAAB/QAAAAAf0AAAAAH9b4AAAB/v/wAAAf9H+AAAH+AvwAAB/QH9AAAf0B",
  "/QAAH9Af0AAB/gL8AAAf9H+AAAH+//AAAB/W+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAG/kAAAAH//gAAAH+QUAAAC/AAAAAA/",
  "gAAAAAP4AAAAAD+AAAAAAvwAAAAAH+QUAAAAf/+AAAABv5AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAB/T+AAAC/+/gAAB/hv4AA",
  "AvwH+AAAP4A/gAAD+AP4AAA/gD+AAAL8B/gAAB/gv4AAAL/7+AAAAf0/gAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAb+gAAAAv//Q",
  "AAAf0L8AAAL4A/QAAD///4AAA///+AAAP4AAAAAC+AAAAAAf4BYAAAC///AAAAG/5QAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAb/AAAAAf/wAAAAL4AAAAAD+AAAAAL//",
  "gAAAC//4AAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/QAAAAAf0AAAAAH9AAAAAB",
  "/QAAAAAf1vkAAAH+//AAAB/0f0AAAf4D+AAAH9A/gAAB/QP4AAAf0D+AAAH9A/gAAB/QP4AAAf0D",
  "+AAAH9A/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf0AAAAAH9AAAA",
  "AB/QAAAAAAAAAAAAH9AAAAAB/QAAAAAf0AAAAAH9AAAAAB/QAAAAAf0AAAAAH9AAAAAB/QAAAAAf",
  "0AAAAAH9AAAAAB/QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH9AA",
  "AAAB/QAAAAAf0AAAAAH9AAAAAB/Qf4AAAf0f4AAAH9f4AAAB/f4AAAAf/4AAAAH/9AAAAB//0AAA",
  "Af2/QAAAH9L9AAAB/Q/0AAAf0D/QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAB/QAAAAAf0AAAAAH9AAAAAB/QAAAAAf0AAAAAH9AAAAAB/QAAAAAf0AAAAAH9AAAAAB/QAA",
  "AAAf0AAAAAH9AAAAAB/QAAAAAf0AAAAAH9AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH9b0L+AB/v/b/4Af9L/S/AH9B/gf0B/Q",
  "f0H9Af0H9B/QH9B/Qf0B/Qf0H9Af0H9B/QH9B/Qf0B/Qf0H9AAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/W+QAAAf7/8AAAH/R/QAAB",
  "/gP4AAAf0D+AAAH9A/gAAB/QP4AAAf0D+AAAH9A/gAAB/QP4AAAf0D+AAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABv+AAAAC//9AA",
  "AB/gvwAAAvwD+AAAP4A/gAAD+AL8AAA/gD+AAAL8A/gAAB/gvwAAAL//0AAAAb/gAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH9bg",
  "AAAB/v4AAAAf9AAAAAH+AAAAAB/QAAAAAf0AAAAAH9AAAAAB/QAAAAAf0AAAAAH9AAAAAB/QAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAb+kAAAAf//QAAAP0FkAAAD9AAAAAAv+kAAAAH//0AAAAGv+AAAAAAvwAAAKQL4AAAC//9A",
  "AAAG/5AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP4AAAAA",
  "D+AAAAAA/gAAAAC//8AAAAv//AAAAA/gAAAAAP4AAAAAD+AAAAAA/gAAAAAP4AAAAAD+AAAAAA/g",
  "AAAAAL/4AAAAAv+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAH8A/gAAB/AP4AAAfwD+AAAH8A/gAAB/AP4AAAfwD+AAAH8A/gAAB",
  "/Af4AAAf4f+AAAC/+/gAAAL9P4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAL8AP4AAA/QH8AAAL4C+AAAB/A/QAAAP0fwAAAC+L4AA",
  "AAP39AAAAC/+AAAAAf/QAAAAD/wAAAAAv4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/QfgL4AP0L8D9AC+C/R/AAfw/4fwAD9fu",
  "L4AA/bnz9AAL60+/AAB/9L/gAAP/C/4AAC/gf9AAAv4D/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf4C/AAAB/R/QAAAL8/gAAAA/",
  "/gAAAAH/wAAAAAv4AAAAAf/QAAAAP/8AAAAL4/gAAAL8H9AAAH9Af0AAAAAAAAAAAAAAAAAAAAAA",
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAL8AP0AAA/QH8AAA",
  "L4C+AAAB/A/QAAAL4fwAAAB/L4AAAAP39AAAAC/+AAAAAP/QAAAAC/wAAAAAf4AAAAAD9AAAAAB+",
  "AAAAAP/QAAAA",
  ].join(""),
  "base64",
);

function glyphAlpha(glyph: number, x: number, y: number): number {
  const index = glyph * GLYPH_CELL * GLYPH_CELL + y * GLYPH_CELL + x;
  const byte = GLYPHS[Math.floor(index / 4)] ?? 0;
  return ((byte >> (6 - (index % 4) * 2)) & 3) / 3;
}

class Canvas {
  readonly pixels = new Uint8Array(OG_IMAGE_WIDTH * OG_IMAGE_HEIGHT * 4);

  setPixel(x: number, y: number, [red, green, blue]: Rgb): void {
    if (x < 0 || y < 0 || x >= OG_IMAGE_WIDTH || y >= OG_IMAGE_HEIGHT) {
      return;
    }
    const offset = (y * OG_IMAGE_WIDTH + x) * 4;
    this.pixels.set([red, green, blue, 255], offset);
  }

  blendPixel(x: number, y: number, color: Rgb, alpha: number): void {
    if (x < 0 || y < 0 || x >= OG_IMAGE_WIDTH || y >= OG_IMAGE_HEIGHT) {
      return;
    }
    const offset = (y * OG_IMAGE_WIDTH + x) * 4;
    color.forEach((channel, index) => {
      const current = this.pixels[offset + index] ?? 0;
      this.pixels[offset + index] = Math.round(
        current + (channel - current) * alpha,
      );
    });
    this.pixels[offset + 3] = 255;
  }

  fillRect(x: number, y: number, width: number, height: number, color: Rgb): void {
    for (let row = y; row < y + height; row++) {
      for (let column = x; column < x + width; column++) {
        this.setPixel(column, row, color);
      }
    }
  }

  fillRoundedRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    color: Rgb,
    alpha = 1,
  ): void {
    for (let row = y; row < y + height; row++) {
      for (let column = x; column < x + width; column++) {
        const nearestX = Math.min(Math.max(column, x + radius), x + width - radius);
        const nearestY = Math.min(Math.max(row, y + radius), y + height - radius);
        if ((column - nearestX) ** 2 + (row - nearestY) ** 2 <= radius ** 2) {
          this.blendPixel(column, row, color, alpha);
        }
      }
    }
  }

  /** Draws text with the bitmap glyphs; `scale` is output pixels per glyph pixel. */
  drawText(x: number, y: number, text: string, scale: number, color: Rgb): void {
    let cursor = x;
    for (const character of text) {
      const glyph = GLYPH_CHARS.indexOf(character);
      if (glyph < 0) {
        continue;
      }
      const width = Math.ceil(GLYPH_CELL * scale);
      const height = Math.ceil(GLYPH_CELL * scale);
      for (let row = 0; row < height; row++) {
        for (let column = 0; column < width; column++) {
          const sourceX = column / scale;
          const sourceY = row / scale;
          const x0 = Math.min(GLYPH_CELL - 1, Math.floor(sourceX));
          const y0 = Math.min(GLYPH_CELL - 1, Math.floor(sourceY));
          const x1 = Math.min(GLYPH_CELL - 1, x0 + 1);
          const y1 = Math.min(GLYPH_CELL - 1, y0 + 1);
          const shareX = sourceX - Math.floor(sourceX);
          const shareY = sourceY - Math.floor(sourceY);
          const alpha =
            glyphAlpha(glyph, x0, y0) * (1 - shareX) * (1 - shareY) +
            glyphAlpha(glyph, x1, y0) * shareX * (1 - shareY) +
            glyphAlpha(glyph, x0, y1) * (1 - shareX) * shareY +
            glyphAlpha(glyph, x1, y1) * shareX * shareY;
          if (alpha > 0) {
            this.blendPixel(cursor + column, y + row, color, alpha);
          }
        }
      }
      cursor += Math.round((GLYPH_WIDTHS[glyph] ?? GLYPH_CELL) * scale);
    }
  }
}

function textWidth(text: string, scale: number): number {
  return [...text].reduce((total, character) => {
    const glyph = GLYPH_CHARS.indexOf(character);
    return total + Math.round((GLYPH_WIDTHS[glyph] ?? GLYPH_CELL) * scale);
  }, 0);
}

function drawBackground(canvas: Canvas): void {
  for (let y = 0; y < OG_IMAGE_HEIGHT; y++) {
    const share = y / OG_IMAGE_HEIGHT;
    const color = BACKGROUND_TOP.map((channel, index) =>
      Math.round(channel + ((BACKGROUND_BOTTOM[index] ?? channel) - channel) * share),
    ) as unknown as Rgb;
    canvas.fillRect(0, y, OG_IMAGE_WIDTH, 1, color);
  }
}

function drawTracks(canvas: Canvas): void {
  TRACKS.forEach((track, index) => {
    const y = 430 + index * 42;
    canvas.fillRoundedRect(70, y, 1060, 30, 8, TRACK_BACKGROUND);
    canvas.drawText(86, y + 7, track.label, 0.75, track.color);
    let x = 250;
    track.clips.forEach((width, clipIndex) => {
      canvas.fillRoundedRect(x, y + 5, width, 20, 6, track.color, clipIndex === 0 ? 0.55 : 0.9);
      x += width + 14;
    });
  });
  canvas.fillRect(759, 415, 3, 195, WHITE);
  for (let row = 0; row < 17; row++) {
    canvas.fillRect(760 - row, 415 + row, row * 2 + 1, 1, WHITE);
  }
}

/** The 1200x630 social preview: product name, promise, and the timeline tracks. */
export function renderOgImage(): RgbaImage {
  const canvas = new Canvas();
  drawBackground(canvas);
  canvas.drawText(70, 54, "Film Scene Builder", 3.6, WHITE);
  canvas.drawText(72, 160, "Plan an AI film on a timeline.", 2, MUTED);
  canvas.drawText(72, 214, "Render it in Invoke with MiniMax H3.", 2, MUTED);
  const badge = "Free - In your browser - No account";
  canvas.fillRoundedRect(70, 300, textWidth(badge, 1.2) + 52, 54, 27, AMBER);
  canvas.drawText(96, 313, badge, 1.2, DARK_TEXT);
  canvas.drawText(70, 372, "invoke.coders.lt", 1.2, FAINT);
  drawTracks(canvas);
  return { width: OG_IMAGE_WIDTH, height: OG_IMAGE_HEIGHT, pixels: canvas.pixels };
}
