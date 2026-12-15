/**
 * A Character mention in a Scene description: `@[Name]`. The brackets allow names with spaces, and
 * prompts replace each mention with the Character's name or reference label.
 */
const MENTION_PATTERN = /@\[([^\]\n]+)\]/g;

export function mentionOf(name: string): string {
  return `@[${name}]`;
}

/** Names mentioned in `text`, each once, in order of first mention. */
export function mentionedNames(text: string): string[] {
  return [...new Set([...text.matchAll(MENTION_PATTERN)].map(nameOfMatch))];
}

function nameOfMatch(match: RegExpMatchArray): string {
  return match[1] ?? "";
}

/** `text` with every mention written as `render` gives it. */
export function renderMentions(
  text: string,
  render: (name: string) => string,
): string {
  return text.replace(MENTION_PATTERN, (_mention, name: string) =>
    render(name),
  );
}

/** `text` with the mentions of `oldName` changed to `newName`. */
export function renameMentions(
  text: string,
  oldName: string,
  newName: string,
): string {
  return renderMentions(text, (name) =>
    mentionOf(name === oldName ? newName : name),
  );
}

export interface TextSelection {
  start: number;
  end: number;
}

/**
 * Puts a mention in place of the selected text, with a space on each side where a word touches it.
 * Gives the new text and the cursor position right after the mention.
 */
export function insertMention(
  text: string,
  selection: TextSelection,
  name: string,
): { text: string; cursor: number } {
  const before = text.slice(0, selection.start);
  const after = text.slice(selection.end);
  const leading = before === "" || /\s$/.test(before) ? "" : " ";
  const trailing = after === "" || /^[\s.,;:!?]/.test(after) ? "" : " ";
  const inserted = `${leading}${mentionOf(name)}${trailing}`;
  return {
    text: `${before}${inserted}${after}`,
    cursor: before.length + inserted.length,
  };
}
