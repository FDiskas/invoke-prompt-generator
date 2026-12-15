import { Badge } from "@/components/ui/badge";
import type { PhraseGroup, PhraseGroupId } from "@/domain/soundPhrases";
import { translate as t } from "@/i18n/translate";
import { hasPhrase, togglePhrase } from "@/lib/phraseList";

const GROUP_LABELS: Record<PhraseGroupId, string> = {
  instruments: t.phrasesInstruments,
  tempo: t.phrasesTempo,
  rhythm: t.phrasesRhythm,
  dynamics: t.phrasesDynamics,
  ambience: t.phrasesAmbience,
  actions: t.phrasesActions,
  human: t.phrasesHuman,
};

interface PhraseSuggestionsProps {
  groups: readonly PhraseGroup[];
  text: string;
  onChange: (text: string) => void;
}

/** Clickable phrases: a click adds the phrase to the text, a second click takes it out. */
export function PhraseSuggestions({
  groups,
  text,
  onChange,
}: PhraseSuggestionsProps) {
  return (
    <div className="flex flex-col gap-2">
      {groups.map((group) => (
        <div
          key={group.id}
          role="group"
          aria-label={GROUP_LABELS[group.id]}
          className="flex flex-col gap-1"
        >
          <span className="text-[11px] font-medium text-muted-foreground uppercase">
            {GROUP_LABELS[group.id]}
          </span>
          <div className="flex flex-wrap gap-1">
            {group.phrases.map((phrase) => {
              const chosen = hasPhrase(text, phrase);
              return (
                <Badge
                  key={phrase}
                  asChild
                  variant={chosen ? "default" : "outline"}
                  className={chosen ? undefined : "hover:bg-accent"}
                >
                  <button
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => onChange(togglePhrase(text, phrase))}
                  >
                    {phrase}
                  </button>
                </Badge>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
