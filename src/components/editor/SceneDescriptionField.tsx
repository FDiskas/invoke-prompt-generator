import { type DragEvent, type ReactNode, useRef } from "react";
import { Field } from "@/components/form/fields";
import { Textarea } from "@/components/ui/textarea";
import {
  insertMention,
  mentionOf,
  type TextSelection,
} from "@/domain/characterMentions";
import type { Character } from "@/domain/schema";
import { translate as t } from "@/i18n/translate";

interface SceneDescriptionFieldProps {
  value: string;
  onChange: (description: string) => void;
  /** Characters offered as tags under the text. */
  characters: readonly Character[];
  action?: ReactNode;
}

function startMentionDrag(event: DragEvent, name: string): void {
  event.dataTransfer.setData("text/plain", mentionOf(name));
  event.dataTransfer.effectAllowed = "copy";
}

/**
 * The Scene description with a tag per Character under it. A click on a tag puts a mention at the
 * cursor; a tag dragged into the text drops the mention where it lands.
 */
export function SceneDescriptionField({
  value,
  onChange,
  characters,
  action,
}: SceneDescriptionFieldProps) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const lastSelection = useRef<TextSelection | undefined>(undefined);

  function rememberSelection() {
    const element = textarea.current;
    if (element) {
      lastSelection.current = {
        start: element.selectionStart,
        end: element.selectionEnd,
      };
    }
  }

  function insert(name: string) {
    const atEnd = { start: value.length, end: value.length };
    const { text, cursor } = insertMention(
      value,
      lastSelection.current ?? atEnd,
      name,
    );
    onChange(text);
    lastSelection.current = { start: cursor, end: cursor };
    requestAnimationFrame(() => {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(cursor, cursor);
    });
  }

  return (
    <Field label={t.sceneDescription} hint={t.sceneDescriptionHint}>
      <Textarea
        ref={textarea}
        rows={4}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onSelect={rememberSelection}
      />
      <div className="flex flex-wrap items-center gap-1">
        {characters.length === 0 ? (
          <span className="text-xs text-muted-foreground">
            {t.sceneMentionNoCharacters}
          </span>
        ) : (
          characters.map((character) => (
            <button
              key={character.id}
              type="button"
              draggable
              onClick={() => insert(character.name)}
              onDragStart={(event) => startMentionDrag(event, character.name)}
              title={t.sceneMentionHint}
              className="cursor-grab rounded-full border px-2 py-0.5 text-xs hover:bg-accent active:cursor-grabbing"
            >
              @{character.name}
            </button>
          ))
        )}
      </div>
      {action}
    </Field>
  );
}
