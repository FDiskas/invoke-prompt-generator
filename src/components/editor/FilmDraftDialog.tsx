import { SparklesIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { createPromptAssistant } from "@/assistant/promptAssistant";
import { AiButtonLabel } from "@/components/feedback/AiButtonLabel";
import { ErrorAlert } from "@/components/feedback/ErrorAlert";
import { Field } from "@/components/form/fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { applyFilmDraft, hasTimelineContent } from "@/domain/filmDraft";
import type { Film } from "@/domain/schema";
import { translate as t, withParams } from "@/i18n/translate";
import { describeError } from "@/services/errorMessage";
import { useAppStore } from "@/state/appStore";

const MIN_LENGTH_SEC = 4;
const MAX_LENGTH_SEC = 120;

/** The length the user typed, or undefined when the field is empty or out of range. */
function lengthOf(typed: string): number | undefined {
  const seconds = Number.parseFloat(typed);
  return Number.isFinite(seconds) &&
    seconds >= MIN_LENGTH_SEC &&
    seconds <= MAX_LENGTH_SEC
    ? seconds
    : undefined;
}

function ReplaceWarning({ film }: { film: Film }) {
  return (
    <Alert variant="warning">
      <TriangleAlertIcon />
      <AlertTitle>{t.filmDraftReplaceTitle}</AlertTitle>
      <AlertDescription>
        {withParams(t.filmDraftReplaceText(film.scenes.length), {
          count: film.scenes.length,
        })}
      </AlertDescription>
    </Alert>
  );
}

interface FilmDraftButtonProps {
  onOpenSettings: () => void;
  /** Called after the drafted Timeline is in the Film. */
  onDrafted: () => void;
}

/**
 * Toolbar button that lets the Prompt Assistant plan the whole Timeline from a short idea. With no
 * assistant set up it opens Settings; with provider "None" it is not shown.
 */
export function FilmDraftButton({
  onOpenSettings,
  onDrafted,
}: FilmDraftButtonProps) {
  const settings = useAppStore((state) => state.settings);
  const [open, setOpen] = useState(false);
  if (settings.assistantProvider === "none") {
    return null;
  }
  const hasAssistant = createPromptAssistant(settings) !== undefined;
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => (hasAssistant ? setOpen(true) : onOpenSettings())}
      >
        <SparklesIcon /> {t.filmDraftButton}
      </Button>
      <FilmDraftDialog
        open={open}
        onOpenChange={setOpen}
        onDrafted={onDrafted}
      />
    </>
  );
}

interface FilmDraftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDrafted: () => void;
}

function FilmDraftDialog({
  open,
  onOpenChange,
  onDrafted,
}: FilmDraftDialogProps) {
  const film = useAppStore((state) => state.film);
  const settings = useAppStore((state) => state.settings);
  const editFilm = useAppStore((state) => state.editFilm);
  const select = useAppStore((state) => state.select);
  const [idea, setIdea] = useState("");
  const [length, setLength] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!film) {
    return null;
  }
  const replaces = hasTimelineContent(film);

  async function draft() {
    const assistant = createPromptAssistant(settings);
    const current = useAppStore.getState().film;
    if (!assistant || !current || !idea.trim()) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      const drafted = await assistant.draftFilm({
        idea: idea.trim(),
        lengthSec: lengthOf(length),
        film: current,
      });
      editFilm((latest) => applyFilmDraft(latest, drafted));
      select({ kind: "film" });
      onOpenChange(false);
      onDrafted();
      toast.success(
        withParams(t.filmDraftDone(drafted.scenes.length), {
          count: drafted.scenes.length,
        }),
      );
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.filmDraftTitle}</DialogTitle>
          <DialogDescription>{t.filmDraftDescription}</DialogDescription>
        </DialogHeader>
        <Field label={t.filmDraftIdea}>
          <Textarea
            rows={4}
            autoFocus
            value={idea}
            disabled={busy}
            placeholder={t.filmDraftIdeaPlaceholder}
            onChange={(event) => setIdea(event.target.value)}
          />
        </Field>
        <Field label={t.filmDraftLength} hint={t.filmDraftLengthHint}>
          <Input
            type="number"
            className="w-32"
            min={MIN_LENGTH_SEC}
            max={MAX_LENGTH_SEC}
            step={1}
            value={length}
            disabled={busy}
            placeholder={t.filmDraftLengthAuto}
            onChange={(event) => setLength(event.target.value)}
          />
        </Field>
        {replaces && <ReplaceWarning film={film} />}
        {error && <ErrorAlert>{error}</ErrorAlert>}
        <DialogFooter>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {t.cancel}
          </Button>
          <Button
            variant={replaces ? "destructive" : "default"}
            disabled={busy || !idea.trim()}
            aria-busy={busy}
            onClick={() => void draft()}
          >
            <AiButtonLabel
              busy={busy}
              label={replaces ? t.filmDraftReplace : t.filmDraftCreate}
            />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
