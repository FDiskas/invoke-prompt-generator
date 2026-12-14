import type { Film } from "@/domain/schema";
import {
  asImportedCopy,
  createCatalogFile,
  parseCatalogFile,
} from "@/storage/catalogTransfer";
import {
  getFilm,
  getImage,
  listImages,
  saveFilm,
  saveImage,
} from "@/storage/database";
import { downloadJson, readJsonFile } from "./fileDownload";

export type ConflictChoice = "overwrite" | "copy";

export async function downloadCatalog(films: readonly Film[]): Promise<void> {
  const file = await createCatalogFile(films, await listImages());
  const date = file.exportedAt.slice(0, 10);
  downloadJson(`film-catalog-${date}.json`, file);
}

export interface ImportOptions {
  chooseOnConflict(film: Film): Promise<ConflictChoice>;
  copySuffix: string;
}

/** Imports a Catalog file and returns how many Films it added or replaced. */
export async function importCatalog(
  file: File,
  options: ImportOptions,
): Promise<number> {
  const catalog = parseCatalogFile(await readJsonFile(file));
  for (const image of catalog.images) {
    if (!(await getImage(image.id))) {
      await saveImage(image);
    }
  }
  for (const film of catalog.films) {
    const existing = await getFilm(film.id);
    const choice = existing
      ? await options.chooseOnConflict(film)
      : "overwrite";
    await saveFilm(
      choice === "copy" ? asImportedCopy(film, options.copySuffix) : film,
    );
  }
  return catalog.films.length;
}
