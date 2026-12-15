import { Redo2Icon, Undo2Icon } from "lucide-react";
import { IconButton } from "@/components/feedback/IconButton";
import { translate as t } from "@/i18n/translate";
import { useAppStore } from "@/state/appStore";

export function HistoryButtons() {
  const canUndo = useAppStore((state) => state.history.past.length > 0);
  const canRedo = useAppStore((state) => state.history.future.length > 0);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);

  return (
    <>
      <IconButton
        label={t.undo}
        shortcut="Ctrl+Z"
        disabled={!canUndo}
        onClick={undo}
      >
        <Undo2Icon />
      </IconButton>
      <IconButton
        label={t.redo}
        shortcut="Ctrl+Y"
        disabled={!canRedo}
        onClick={redo}
      >
        <Redo2Icon />
      </IconButton>
    </>
  );
}
