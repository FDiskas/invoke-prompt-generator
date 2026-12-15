import { TriangleAlertIcon } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { translate as t } from "@/i18n/translate";

interface SpeakerChoices {
  addNarrator: () => void;
  addCharacter: () => void;
}

/**
 * Asks who speaks a Dialogue Line dropped into a Film with no Characters. A shadcn Alert in a
 * custom toast: sonner's own action and cancel buttons sit beside the text and squeeze it.
 */
export function showNeedSpeakerToast({
  addNarrator,
  addCharacter,
}: SpeakerChoices) {
  toast.custom((id) => {
    const choose = (add: () => void) => () => {
      toast.dismiss(id);
      add();
    };
    return (
      <div className="w-(--width) rounded-lg bg-popover shadow-lg">
        <Alert variant="warning">
          <TriangleAlertIcon />
          <AlertTitle>{t.dialogueNeedsSpeakerTitle}</AlertTitle>
          <AlertDescription>
            <p>{t.dialogueNeedsCharacter}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              <Button size="sm" onClick={choose(addNarrator)}>
                {t.dialogueAddNarratorAndLine}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={choose(addCharacter)}
              >
                {t.dialogueAddCharacterAndLine}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    );
  });
}
