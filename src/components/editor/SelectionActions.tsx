import { CopyIcon, ScissorsIcon, Trash2Icon } from "lucide-react";
import { IconButton } from "@/components/feedback/IconButton";
import type { Scene } from "@/domain/schema";
import { translate as t } from "@/i18n/translate";
import { useAppStore } from "@/state/appStore";
import { selectedItem, useItemActions, useSceneActions } from "./itemActions";

interface TargetActions {
  duplicate: () => void;
  cut: () => void;
  remove: () => void;
}

function useSelectedScene(): Scene | undefined {
  return useAppStore((state) => {
    const { selection, film } = state;
    return selection.kind === "scene"
      ? film?.scenes.find((scene) => scene.id === selection.sceneId)
      : undefined;
  });
}

/** What the toolbar buttons do for the selection; undefined when no Scene or item is selected. */
function useTargetActions(): TargetActions | undefined {
  const selection = useAppStore((state) => state.selection);
  const scene = useSelectedScene();
  const item = selectedItem(selection);
  const sceneActions = useSceneActions();
  const itemActions = useItemActions();

  if (scene) {
    return {
      duplicate: () => sceneActions.duplicate(scene.id),
      cut: () => sceneActions.split(scene, scene.durationSec / 2),
      remove: () => sceneActions.remove(scene.id),
    };
  }
  if (item) {
    return {
      duplicate: () => itemActions.duplicate(item),
      cut: () => itemActions.split(item),
      remove: () => itemActions.remove(item),
    };
  }
  return undefined;
}

/**
 * Duplicate, cut in two and delete for the selected Scene or Timeline item; disabled while neither
 * is selected. Cut splits at the middle and selects the second part.
 */
export function SelectionActions() {
  const target = useTargetActions();

  return (
    <>
      <IconButton
        label={t.duplicate}
        shortcut="Ctrl+D"
        disabled={!target}
        onClick={target?.duplicate}
      >
        <CopyIcon />
      </IconButton>
      <IconButton label={t.splitScene} disabled={!target} onClick={target?.cut}>
        <ScissorsIcon />
      </IconButton>
      <IconButton
        label={t.delete}
        shortcut="Delete"
        disabled={!target}
        onClick={target?.remove}
      >
        <Trash2Icon />
      </IconButton>
    </>
  );
}
