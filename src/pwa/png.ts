import { deflateSync } from "node:zlib";

const PNG_SIGNATURE = Uint8Array.of(
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
);
const BYTES_PER_PIXEL = 4;
const BIT_DEPTH = 8;
const COLOR_TYPE_RGBA = 6;
const FILTER_NONE = 0;

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) {
    crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeAndData = new Uint8Array(4 + data.length);
  typeAndData.set(new TextEncoder().encode(type));
  typeAndData.set(data, 4);
  const result = new Uint8Array(12 + data.length);
  const view = new DataView(result.buffer);
  view.setUint32(0, data.length);
  result.set(typeAndData, 4);
  view.setUint32(8 + data.length, crc32(typeAndData));
  return result;
}

export interface RgbaImage {
  width: number;
  height: number;
  /** Row-major RGBA bytes, `width * height * 4` long. */
  pixels: Uint8Array;
}

/** Encodes an RGBA image as a PNG file. */
export function encodePng({ width, height, pixels }: RgbaImage): Uint8Array {
  if (pixels.length !== width * height * BYTES_PER_PIXEL) {
    throw new Error(
      `Expected ${width * height * BYTES_PER_PIXEL} RGBA bytes, got ${pixels.length}`,
    );
  }
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header.set([BIT_DEPTH, COLOR_TYPE_RGBA], 8);

  const rowLength = width * BYTES_PER_PIXEL;
  const scanlines = new Uint8Array(height * (rowLength + 1));
  for (let row = 0; row < height; row++) {
    scanlines[row * (rowLength + 1)] = FILTER_NONE;
    scanlines.set(
      pixels.subarray(row * rowLength, (row + 1) * rowLength),
      row * (rowLength + 1) + 1,
    );
  }

  const parts = [
    PNG_SIGNATURE,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(scanlines)),
    chunk("IEND", new Uint8Array()),
  ];
  const file = new Uint8Array(
    parts.reduce((total, part) => total + part.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    file.set(part, offset);
    offset += part.length;
  }
  return file;
}
