import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import type { Film } from "@/domain/schema";
import { upgradeFilm } from "@/domain/filmUpgrade";
import { DEFAULT_INVOKE_URL } from "@/landing/content";

export interface StoredImage {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  /** Name Invoke gave the image on upload; never exported. */
  invokeImageName?: string;
}

export const ASSISTANT_PROVIDERS = ["none", "openai", "gemini"] as const;
export type AssistantProvider = (typeof ASSISTANT_PROVIDERS)[number];

export interface AppSettings {
  assistantProvider: AssistantProvider;
  openaiKey: string;
  openaiModel: string;
  geminiKey: string;
  geminiModel: string;
  /** Let the Prompt Assistant keep explicit adult content instead of softening it. */
  nsfw: boolean;
  invokeUrl: string;
  invokeToken: string;
  /** Keys of the Invoke models to put in exported workflows; "" lets the app choose. */
  invokeMainModelKey: string;
  invokeFl2vaTransformerKey: string;
  invokeRef2vaTransformerKey: string;
  invokeTextEncoderKey: string;
  invokeTurboLoraKey: string;
  /** Save the open Film a moment after each edit; off means only Save or Ctrl+S saves it. */
  autosave: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  assistantProvider: "gemini",
  openaiKey: "",
  openaiModel: "",
  geminiKey: "",
  geminiModel: "",
  nsfw: false,
  invokeUrl: DEFAULT_INVOKE_URL,
  invokeToken: "",
  invokeMainModelKey: "",
  invokeFl2vaTransformerKey: "",
  invokeRef2vaTransformerKey: "",
  invokeTextEncoderKey: "",
  invokeTurboLoraKey: "",
  autosave: true,
};

const SETTINGS_KEY = "app";

interface FilmBuilderDb extends DBSchema {
  films: { key: string; value: Film; indexes: { updatedAt: string } };
  images: { key: string; value: StoredImage };
  settings: { key: string; value: AppSettings };
}

const DATABASE_NAME = "film-scene-builder";
const DATABASE_VERSION = 1;

let connection: Promise<IDBPDatabase<FilmBuilderDb>> | undefined;

function database(): Promise<IDBPDatabase<FilmBuilderDb>> {
  connection ??= openDB<FilmBuilderDb>(DATABASE_NAME, DATABASE_VERSION, {
    upgrade(db) {
      const films = db.createObjectStore("films", { keyPath: "id" });
      films.createIndex("updatedAt", "updatedAt");
      db.createObjectStore("images", { keyPath: "id" });
      db.createObjectStore("settings");
    },
  });
  return connection;
}

export async function listFilms(): Promise<Film[]> {
  const films = await (await database()).getAllFromIndex("films", "updatedAt");
  return films.reverse().map(upgradeFilm);
}

export async function getFilm(id: string): Promise<Film | undefined> {
  const film = await (await database()).get("films", id);
  return film && upgradeFilm(film);
}

export async function saveFilm(film: Film): Promise<void> {
  await (await database()).put("films", film);
}

export async function deleteFilm(id: string): Promise<void> {
  await (await database()).delete("films", id);
}

export async function getImage(id: string): Promise<StoredImage | undefined> {
  return (await database()).get("images", id);
}

export async function saveImage(image: StoredImage): Promise<void> {
  await (await database()).put("images", image);
}

export async function listImages(): Promise<StoredImage[]> {
  return (await database()).getAll("images");
}

/** Settings saved so far, with defaults for the rest; a blank Invoke URL gets the default URL again. */
export async function loadSettings(): Promise<AppSettings> {
  const stored = await (await database()).get("settings", SETTINGS_KEY);
  const settings = { ...DEFAULT_SETTINGS, ...stored };
  return {
    ...settings,
    invokeUrl: settings.invokeUrl.trim() || DEFAULT_INVOKE_URL,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await (await database()).put("settings", settings, SETTINGS_KEY);
}
