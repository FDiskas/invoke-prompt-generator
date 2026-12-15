import { toast } from "sonner";
import { removeScene, removeTrackItem } from "@/domain/filmEdits";
import { removeFilmMusic } from "@/domain/filmMusic";
import {
  type CopiedItem,
  duplicateItem,
  type ItemRef,
  type PlacedCopy,
  pasteItem,
} from "@/domain/itemCopies";
import { splitItem } from "@/domain/itemSplit";
import {
  duplicateScene,
  pasteScene,
  type PlacedScene,
} from "@/domain/sceneCopies";
import { splitScene } from "@/domain/sceneSplit";
import type { Film, Scene } from "@/domain/schema";
import { translate as t, withParams } from "@/i18n/translate";
import { type Selection, useAppStore } from "@/state/appStore";

/** The Timeline item a selection points at, if it points at one. */
export function selectedItem(selection: Selection): ItemRef | undefined {
  switch (selection.kind) {
    case "filmMusic":
      return { track: "filmMusic", itemId: selection.itemId };
    case "dialogueLines":
    case "sounds":
    case "cameraMoves":
      return {
        track: selection.kind,
        sceneId: selection.sceneId,
        itemId: selection.itemId,
      };
    default:
      return undefined;
  }
}

function selectionOf(ref: ItemRef): Selection {
  return ref.track === "filmMusic"
    ? { kind: "filmMusic", itemId: ref.itemId }
    : { kind: ref.track, sceneId: ref.sceneId, itemId: ref.itemId };
}

/** The Scene a selection belongs to: the selected Scene, or the Scene of the selected item. */
export function selectedSceneId(selection: Selection): string | undefined {
  return "sceneId" in selection ? selection.sceneId : undefined;
}

/** Duplicate, paste, split and remove for Timeline items; selects what it creates. */
export function useItemActions() {
  const editFilm = useAppStore((state) => state.editFilm);
  const select = useAppStore((state) => state.select);

  function place(
    makeCopy: (film: Film) => PlacedCopy | undefined,
    failure: string = t.timelineNoRoom,
  ) {
    const film = useAppStore.getState().film;
    const placed = film && makeCopy(film);
    if (!placed) {
      toast.warning(failure);
      return;
    }
    editFilm(() => placed.film);
    select(selectionOf(placed.ref));
  }

  return {
    duplicate: (ref: ItemRef) => place((film) => duplicateItem(film, ref)),
    paste: (copied: CopiedItem, sceneId: string | undefined) =>
      place((film) => pasteItem(film, copied, sceneId)),
    /** Cuts the item in two at its middle and selects the second part. */
    split: (ref: ItemRef) =>
      place((film) => splitItem(film, ref), t.splitItemTooShort),
    remove: (ref: ItemRef) => {
      editFilm((film) =>
        ref.track === "filmMusic"
          ? removeFilmMusic(film, ref.itemId)
          : removeTrackItem(film, ref.sceneId, ref.track, ref.itemId),
      );
      select({ kind: "film" });
    },
  };
}

function copyTitle(scene: Scene): string {
  return `${scene.title} ${t.catalogCopySuffix}`;
}

function splitTitle(scene: Scene): string {
  return withParams(t.splitSceneTitle, { title: scene.title });
}

/** Duplicate, paste, split and remove for whole Scenes; selects the new Scene. */
export function useSceneActions() {
  const editFilm = useAppStore((state) => state.editFilm);
  const select = useAppStore((state) => state.select);

  function place(makeCopy: (film: Film) => PlacedScene | undefined): boolean {
    const film = useAppStore.getState().film;
    const placed = film && makeCopy(film);
    if (placed) {
      editFilm(() => placed.film);
      select({ kind: "scene", sceneId: placed.sceneId });
    }
    return placed !== undefined;
  }

  return {
    duplicate: (sceneId: string) =>
      place((film) => duplicateScene(film, sceneId, copyTitle)),
    /** Pastes after `afterSceneId`, or at the end of the Film. */
    paste: (scene: Scene, afterSceneId: string | undefined) =>
      place((film) =>
        pasteScene(film, scene, { title: copyTitle(scene), afterSceneId }),
      ),
    /** Splits the Scene near `atSec` into two Scenes; tells the user when it is too short. */
    split: (scene: Scene, atSec: number) => {
      const split = place((film) =>
        splitScene(film, scene.id, { atSec, secondTitle: splitTitle(scene) }),
      );
      if (!split) {
        toast.error(t.splitSceneTooShort);
      }
    },
    remove: (sceneId: string) => {
      editFilm((film) => removeScene(film, sceneId));
      select({ kind: "film" });
    },
  };
}
