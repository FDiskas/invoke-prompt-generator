import { create } from "zustand";
import { createExample, type ExampleId } from "@/domain/examples/examples";
import { createFilm, newId } from "@/domain/factories";
import { fitFilmToScenes } from "@/domain/filmEdits";
import type { Film } from "@/domain/schema";
import {
  EMPTY_MODEL_CATALOG,
  type InvokeModelCatalog,
} from "@/invoke/invokeModels";
import type { InvokeConnection } from "@/invoke/invokeSetup";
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
import {
  EMPTY_HISTORY,
  type EditHistory,
  type HistoryMove,
  recordEdit,
  redoEdit,
  undoEdit,
} from "./editHistory";

const AUTOSAVE_DELAY_MS = 400;

export type Selection =
  | { kind: "film" }
  | { kind: "scene"; sceneId: string }
  | { kind: "character"; characterId: string }
  | {
      kind: "dialogueLines" | "sounds" | "cameraMoves";
      sceneId: string;
      itemId: string;
    }
  | { kind: "filmMusic"; itemId: string };

export type View = "catalog" | "editor";

interface AppState {
  view: View;
  films: Film[];
  film: Film | undefined;
  selection: Selection;
  settings: AppSettings;
  imageUrls: Record<string, string>;
  /** MiniMax H3 models of the connected Invoke; empty without an Invoke Connection. */
  invokeModels: InvokeModelCatalog;
  invokeConnection: InvokeConnection;
  /** Undo and redo steps of the open Film. */
  history: EditHistory;
  /** When the open Film was last saved. */
  savedAt: string | undefined;
  /** The open Film has edits that are not saved yet. */
  unsavedChanges: boolean;
  /** A close waits for the user to save or discard unsaved changes (manual save only). */
  closeRequested: boolean;
  /** Reads the Invoke model list; rethrows a failed request after it marks the connection failed. */
  loadInvokeModels(): Promise<void>;
  loadApp(): Promise<void>;
  refreshCatalog(): Promise<void>;
  createFilm(title: string): Promise<void>;
  /** Saves a new copy of an example Film and opens it. */
  createExampleFilm(exampleId: ExampleId): Promise<void>;
  openFilm(filmId: string): Promise<void>;
  /** Closes the Film. With autosave it saves first; with manual save unsaved edits are lost. */
  closeFilm(): Promise<void>;
  /** Closes the Film, or with manual save and unsaved edits asks first (`closeRequested`). */
  requestCloseFilm(): Promise<void>;
  cancelCloseFilm(): void;
  saveNow(): Promise<void>;
  undo(): void;
  redo(): void;
  removeFilm(filmId: string): Promise<void>;
  /** Applies `change`, then keeps the Film length, items and Film music in step with the Scenes. */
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

function scheduleAutosave(): void {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(
    () => void useAppStore.getState().saveNow(),
    AUTOSAVE_DELAY_MS,
  );
}

/** State for a Film that was just opened or created: saved, nothing to undo. */
function openedFilm(film: Film) {
  return {
    film,
    view: "editor" as const,
    selection: { kind: "film" } as const,
    history: EMPTY_HISTORY,
    savedAt: film.updatedAt,
    unsavedChanges: false,
    closeRequested: false,
  };
}

/** Manual save is on and the open Film has edits that closing it would lose. */
export function mayLoseEdits(state: {
  unsavedChanges: boolean;
  settings: AppSettings;
}): boolean {
  return state.unsavedChanges && !state.settings.autosave;
}

/** True when the selected Scene, Character or item is still in the Film. */
function selectionExists(film: Film, selection: Selection): boolean {
  switch (selection.kind) {
    case "film":
      return true;
    case "scene":
      return film.scenes.some((scene) => scene.id === selection.sceneId);
    case "character":
      return film.characters.some(
        (character) => character.id === selection.characterId,
      );
    case "filmMusic":
      return (film.music ?? []).some((item) => item.id === selection.itemId);
    default:
      return film.scenes.some(
        (scene) =>
          scene.id === selection.sceneId &&
          scene[selection.kind].some((item) => item.id === selection.itemId),
      );
  }
}

export const useAppStore = create<AppState>()((set, get) => ({
  view: "catalog",
  films: [],
  film: undefined,
  selection: { kind: "film" },
  settings: DEFAULT_SETTINGS,
  imageUrls: {},
  invokeModels: EMPTY_MODEL_CATALOG,
  invokeConnection: "off",
  history: EMPTY_HISTORY,
  savedAt: undefined,
  unsavedChanges: false,
  closeRequested: false,

  async loadInvokeModels() {
    const client = invokeClientFor(get().settings);
    if (!client) {
      set({ invokeModels: EMPTY_MODEL_CATALOG, invokeConnection: "off" });
      return;
    }
    try {
      const invokeModels = await client.listMiniMaxModels();
      set({ invokeModels, invokeConnection: "ready" });
    } catch (error) {
      set({ invokeModels: EMPTY_MODEL_CATALOG, invokeConnection: "failed" });
      throw error;
    }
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
    set(openedFilm(film));
  },

  async createExampleFilm(exampleId) {
    const film = createExample(exampleId);
    await saveFilm(film);
    set(openedFilm(film));
  },

  async openFilm(filmId) {
    const film = await getFilm(filmId);
    if (film) {
      set(openedFilm(film));
    }
  },

  async closeFilm() {
    clearTimeout(autosaveTimer);
    const { film, unsavedChanges, settings } = get();
    if (film && unsavedChanges && settings.autosave) {
      await saveFilm(film);
    }
    set({
      film: undefined,
      view: "catalog",
      history: EMPTY_HISTORY,
      unsavedChanges: false,
      closeRequested: false,
      films: await listFilms(),
    });
  },

  async requestCloseFilm() {
    if (mayLoseEdits(get())) {
      set({ closeRequested: true });
      return;
    }
    await get().closeFilm();
  },

  cancelCloseFilm() {
    set({ closeRequested: false });
  },

  async saveNow() {
    clearTimeout(autosaveTimer);
    const film = get().film;
    if (!film) {
      return;
    }
    await saveFilm(film);
    const current = get().film;
    if (current?.id === film.id) {
      set({
        savedAt: new Date().toISOString(),
        unsavedChanges: current !== film,
      });
    }
  },

  undo() {
    const { film, history } = get();
    applyHistoryMove(film && undoEdit(history, film));
  },

  redo() {
    const { film, history } = get();
    applyHistoryMove(film && redoEdit(history, film));
  },

  async removeFilm(filmId) {
    await deleteFilm(filmId);
    await get().refreshCatalog();
  },

  editFilm(change) {
    const { film: current, history } = get();
    if (!current) {
      return;
    }
    const film = {
      ...fitFilmToScenes(change(current)),
      updatedAt: new Date().toISOString(),
    };
    set({
      film,
      history: recordEdit(history, current, Date.now()),
      unsavedChanges: true,
    });
    autosaveIfEnabled();
  },

  select(selection) {
    set({ selection });
  },

  async updateSettings(change) {
    const settings = { ...get().settings, ...change };
    set({ settings });
    await saveSettings(settings);
    if (settings.autosave && get().unsavedChanges) {
      await get().saveNow();
    }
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

/** With autosave, saves the edited Film after a short pause. */
function autosaveIfEnabled(): void {
  if (useAppStore.getState().settings.autosave) {
    scheduleAutosave();
  }
}

/** Shows the Film of an undo or redo; a selection that no longer exists falls back to the Film. */
function applyHistoryMove(move: HistoryMove | undefined): void {
  if (!move) {
    return;
  }
  const { selection } = useAppStore.getState();
  useAppStore.setState({
    film: move.film,
    history: move.history,
    unsavedChanges: true,
    selection: selectionExists(move.film, selection)
      ? selection
      : { kind: "film" },
  });
  autosaveIfEnabled();
}
