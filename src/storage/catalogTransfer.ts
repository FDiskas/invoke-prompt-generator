import { z } from "zod";
import { newId } from "@/domain/factories";
import { type Film, filmSchema, type Lora } from "@/domain/schema";
import type { StoredImage } from "./database";

const CATALOG_FORMAT = "film-scene-builder-catalog";
const CATALOG_VERSION = 1;
const BASE64_CHUNK = 0x8000;

const exportedImageSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  base64: z.string(),
});

const catalogFileSchema = z.object({
  format: z.literal(CATALOG_FORMAT),
  version: z.literal(CATALOG_VERSION),
  exportedAt: z.string(),
  films: z.array(filmSchema),
  images: z.array(exportedImageSchema),
});

export type CatalogFile = z.infer<typeof catalogFileSchema>;

export interface ImportedCatalog {
  films: Film[];
  images: StoredImage[];
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + BASE64_CHUNK),
    );
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function withoutInvokeModel({
  invokeModel: _invokeModel,
  ...lora
}: Lora): Lora {
  return lora;
}

/** Removes everything that only makes sense for one Invoke server. */
export function stripInvokeIds(film: Film): Film {
  return {
    ...film,
    loras: film.loras.map(withoutInvokeModel),
    characters: film.characters.map((character) => ({
      ...character,
      loras: character.loras.map(withoutInvokeModel),
    })),
  };
}

export function referencedImageIds(film: Film): string[] {
  return [
    ...film.scenes.map((scene) => scene.startImageId),
    ...film.characters.map((character) => character.referenceImageId),
  ].filter((imageId): imageId is string => Boolean(imageId));
}

export async function createCatalogFile(
  films: readonly Film[],
  images: readonly StoredImage[],
): Promise<CatalogFile> {
  const wantedIds = new Set(films.flatMap(referencedImageIds));
  const exportedImages = await Promise.all(
    images
      .filter((image) => wantedIds.has(image.id))
      .map(async (image) => ({
        id: image.id,
        name: image.name,
        mimeType: image.mimeType,
        base64: bytesToBase64(new Uint8Array(await image.blob.arrayBuffer())),
      })),
  );
  return {
    format: CATALOG_FORMAT,
    version: CATALOG_VERSION,
    exportedAt: new Date().toISOString(),
    films: films.map(stripInvokeIds),
    images: exportedImages,
  };
}

export function parseCatalogFile(json: unknown): ImportedCatalog {
  const file = catalogFileSchema.parse(json);
  return {
    films: file.films,
    images: file.images.map((image) => ({
      id: image.id,
      name: image.name,
      mimeType: image.mimeType,
      blob: new Blob([base64ToBytes(image.base64)], { type: image.mimeType }),
    })),
  };
}

/** A copy of an imported Film that cannot collide with the one already in the Catalog. */
export function asImportedCopy(film: Film, copySuffix: string): Film {
  return {
    ...film,
    id: newId(),
    title: `${film.title} ${copySuffix}`,
    updatedAt: new Date().toISOString(),
  };
}
