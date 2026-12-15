export interface TextPart {
  text: string;
  changed: boolean;
}

/**
 * Sentences and lines with the spaces after them, so that joining the pieces
 * gives the text back. A sentence ends at . ! or ? before a space or line break.
 */
function piecesOf(text: string): string[] {
  return (
    text
      .match(/[^\n.!?]*(?:[.!?]+(?=\s|$)|[^\n]*?(?=\n|$))\s*/g)
      ?.filter((piece) => piece !== "") ?? []
  );
}

function sentenceKey(piece: string): string {
  return piece.trim().replace(/\s+/g, " ");
}

/**
 * Splits `after` into sentences and marks each sentence that `before` does not
 * contain. Whole sentences are compared, so a small edit marks its sentence only.
 */
export function changedSentences(before: string, after: string): TextPart[] {
  const known = new Set(piecesOf(before).map(sentenceKey));
  const parts: TextPart[] = [];
  for (const piece of piecesOf(after)) {
    const key = sentenceKey(piece);
    const changed = key !== "" && !known.has(key);
    const last = parts.at(-1);
    if (last && last.changed === changed) {
      last.text += piece;
    } else {
      parts.push({ text: piece, changed });
    }
  }
  return parts;
}
