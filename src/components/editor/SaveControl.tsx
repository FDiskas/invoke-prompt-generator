import { ChevronDownIcon, SaveIcon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Kbd } from "@/components/ui/kbd";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { translate as t, withParams } from "@/i18n/translate";
import { formatRelativeTime } from "@/lib/relativeTime";
import { mayLoseEdits, useAppStore } from "@/state/appStore";

const SAVED_TIME_REFRESH_MS = 15_000;

type SaveMode = "auto" | "manual";

/** Re-renders every few seconds, so "Saved 1 minute ago" keeps up with the clock. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), SAVED_TIME_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function SaveStatus() {
  const savedAt = useAppStore((state) => state.savedAt);
  const unsavedChanges = useAppStore((state) => state.unsavedChanges);
  const autosave = useAppStore((state) => state.settings.autosave);
  const now = useNow();

  if (unsavedChanges) {
    return (
      <span
        role="status"
        className="flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground"
      >
        {!autosave && (
          <span aria-hidden className="size-1.5 rounded-full bg-warning" />
        )}
        {autosave ? t.saving : t.unsavedChanges}
      </span>
    );
  }
  if (!savedAt) {
    return null;
  }
  const date = new Date(savedAt);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="text-xs whitespace-nowrap text-muted-foreground">
          {withParams(t.savedAgo, {
            time: formatRelativeTime(date, now < date ? date : now),
          })}
        </span>
      </TooltipTrigger>
      <TooltipContent>{date.toLocaleString()}</TooltipContent>
    </Tooltip>
  );
}

/** Save button, a menu to choose autosave or manual save, and the time of the last save. */
export function SaveControl() {
  const unsavedChanges = useAppStore((state) => state.unsavedChanges);
  const autosave = useAppStore((state) => state.settings.autosave);
  const saveNow = useAppStore((state) => state.saveNow);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const mode: SaveMode = autosave ? "auto" : "manual";

  return (
    <div className="flex items-center gap-2">
      <ButtonGroup>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              disabled={autosave || !unsavedChanges}
              aria-keyshortcuts="Ctrl+S"
              onClick={() => void saveNow()}
            >
              <SaveIcon />
              {autosave ? t.saveModeAuto : t.save}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            {t.saveShortcut}
            <Kbd className="ml-2">Ctrl+S</Kbd>
          </TooltipContent>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon-sm" aria-label={t.saveOptions}>
              <ChevronDownIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>{t.saveOptions}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={mode}
              onValueChange={(value) =>
                void updateSettings({ autosave: value === "auto" })
              }
            >
              <DropdownMenuRadioItem value="auto">
                <SaveModeLabel
                  title={t.saveModeAuto}
                  hint={t.saveModeAutoHint}
                />
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="manual">
                <SaveModeLabel
                  title={t.saveModeManual}
                  hint={t.saveModeManualHint}
                />
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </ButtonGroup>
      <div className="w-36 truncate">
        <SaveStatus />
      </div>
    </div>
  );
}

function SaveModeLabel({ title, hint }: { title: string; hint: string }) {
  return (
    <span className="flex flex-col">
      <span>{title}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </span>
  );
}

/**
 * Asks to save or discard unsaved edits before the Film closes (manual save only), and makes the
 * browser ask before a reload or tab close would lose them.
 */
export function UnsavedChangesGuard() {
  const closeRequested = useAppStore((state) => state.closeRequested);
  const editsAtRisk = useAppStore(mayLoseEdits);
  const saveNow = useAppStore((state) => state.saveNow);
  const closeFilm = useAppStore((state) => state.closeFilm);
  const cancelCloseFilm = useAppStore((state) => state.cancelCloseFilm);

  useEffect(() => {
    if (!editsAtRisk) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [editsAtRisk]);

  return (
    <AlertDialog
      open={closeRequested}
      onOpenChange={(open) => !open && cancelCloseFilm()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.unsavedTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {t.unsavedDescription}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => void closeFilm()}
          >
            {t.unsavedDiscard}
          </AlertDialogAction>
          <AlertDialogAction
            onClick={() => void saveNow().then(() => closeFilm())}
          >
            {t.unsavedSaveAndClose}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
