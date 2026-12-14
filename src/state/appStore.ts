import { create } from "zustand";
import { createFilm, newId } from "@/domain/factories";
import type { Film, InvokeModelIdentifier } from "@/domain/schema";
import { invokeClientFor } from "@/services/workflowExport";
import {
  type AppSettings,
  DEFAULT_SETTINGS,
  deleteFilm,
  getFilm,
  getImage,
  listFilms,
  loadSettings,
  type StoredImage,
  saveFilm,
  saveImage,
  saveSettings,
} from "@/storage/database";

const AUTOSAVE_DELAY_MS = 400;

export type Selection =
  | { kind: "film" }
  | { kind: "scene"; sceneId: string }
  | { kind: "character"; characterId: string }
  | {
      kind: "dialogueLines" | "sounds" | "cameraMoves";
      sceneId: string;
      itemId: string;
    };

export type View = "catalog" | "editor";

interface AppState {
  view: View;
  films: Film[];
  film: Film | undefined;
  selection: Selection;
  settings: AppSettings;
  imageUrls: Record<string, string>;
  invokeLoras: InvokeModelIdentifier[];
  loadInvokeLoras(): Promise<void>;
  loadApp(): Promise<void>;
  refreshCatalog(): Promise<void>;
  createFilm(title: string): Promise<void>;
  openFilm(filmId: string): Promise<void>;
  closeFilm(): Promise<void>;
  removeFilm(filmId: string): Promise<void>;
  editFilm(change: (film: Film) => Film): void;
  select(selection: Selection): void;
  updateSettings(change: Partial<AppSettings>): Promise<void>;
  addImage(file: File): Promise<string>;
  rememberInvokeImageName(
    imageId: string,
    invokeImageName: string,
  ): Promise<void>;
  ensureImageUrls(imageIds: readonly string[]): Promise<void>;
}

let autosaveTimer: ReturnType<typeof setTimeout> | undefined;

function scheduleAutosave(film: Film): void {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => void saveFilm(film), AUTOSAVE_DELAY_MS);
}

async function flushAutosave(film: Film | undefined): Promise<void> {
  clearTimeout(autosaveTimer);
  if (film) {
    await saveFilm(film);
  }
}

export const useAppStore = create<AppState>()((set, get) => ({
  view: "catalog",
  films: [],
  film: undefined,
  selection: { kind: "film" },
  settings: DEFAULT_SETTINGS,
  imageUrls: {},
  invokeLoras: [],

  async loadInvokeLoras() {
    const client = invokeClientFor(get().settings);
    set({ invokeLoras: client ? await client.listMiniMaxLoras() : [] });
  },

  async loadApp() {
    const [films, settings] = await Promise.all([listFilms(), loadSettings()]);
    set({ films, settings });
  },

  async refreshCatalog() {
    set({ films: await listFilms() });
  },

  async createFilm(title) {
    const film = createFilm(title);
    await saveFilm(film);
    set({ film, view: "editor", selection: { kind: "film" } });
  },

  async openFilm(filmId) {
    const film = await getFilm(filmId);
    if (film) {
      set({ film, view: "editor", selection: { kind: "film" } });
    }
  },

  async closeFilm() {
    await flushAutosave(get().film);
    set({ film: undefined, view: "catalog", films: await listFilms() });
  },

  async removeFilm(filmId) {
    await deleteFilm(filmId);
    await get().refreshCatalog();
  },

  editFilm(change) {
    const current = get().film;
    if (!current) {
      return;
    }
    const film = { ...change(current), updatedAt: new Date().toISOString() };
    set({ film });
    scheduleAutosave(film);
  },

  select(selection) {
    set({ selection });
  },

  async updateSettings(change) {
    const settings = { ...get().settings, ...change };
    set({ settings });
    await saveSettings(settings);
  },

  async addImage(file) {
    const image: StoredImage = {
      id: newId(),
      name: file.name,
      mimeType: file.type,
      blob: file,
    };
    await saveImage(image);
    set({
      imageUrls: { ...get().imageUrls, [image.id]: URL.createObjectURL(file) },
    });
    return image.id;
  },

  async rememberInvokeImageName(imageId, invokeImageName) {
    const image = await getImage(imageId);
    if (image) {
      await saveImage({ ...image, invokeImageName });
    }
  },

  async ensureImageUrls(imageIds) {
    const known = get().imageUrls;
    const missing = imageIds.filter((imageId) => !known[imageId]);
    if (missing.length === 0) {
      return;
    }
    const images = await Promise.all(missing.map(getImage));
    const urls = Object.fromEntries(
      images
        .filter((image) => image !== undefined)
        .map((image) => [image.id, URL.createObjectURL(image.blob)]),
    );
    set({ imageUrls: { ...get().imageUrls, ...urls } });
  },
}));
