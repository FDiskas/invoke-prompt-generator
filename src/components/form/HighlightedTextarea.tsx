import { useMemo, useRef } from "react";
import { Textarea } from "@/components/ui/textarea";
import { changedSentences } from "@/lib/textDiff";

export const CHANGE_MARK_CLASS =
  "rounded-sm bg-info/15 text-transparent dark:bg-info/20";

interface HighlightedTextareaProps {
  value: string;
  /** Sentences of `value` that this text does not have are marked; undefined marks nothing. */
  compareWith: string | undefined;
  onChange: (value: string) => void;
}

/**
 * A textarea with a layer on top that marks changed sentences. The layer has the
 * same box and wrapping as the textarea, transparent text, and lets clicks through.
 */
export function HighlightedTextarea({
  value,
  compareWith,
  onChange,
}: HighlightedTextareaProps) {
  const layer = useRef<HTMLDivElement>(null);
  const parts = useMemo(
    () =>
      compareWith === undefined ? [] : changedSentences(compareWith, value),
    [compareWith, value],
  );

  return (
    <div className="relative">
      <Textarea
        rows={4}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          if (layer.current) {
            layer.current.scrollTop = event.currentTarget.scrollTop;
          }
        }}
      />
      {parts.length > 0 && (
        <div
          ref={layer}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-md border border-transparent px-3 py-2 text-base break-words whitespace-pre-wrap text-transparent md:text-sm"
        >
          {parts.map((part, index) =>
            part.changed ? (
              <mark key={index} className={CHANGE_MARK_CLASS}>
                {part.text}
              </mark>
            ) : (
              <span key={index}>{part.text}</span>
            ),
          )}
        </div>
      )}
    </div>
  );
}
