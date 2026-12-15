const SEPARATOR = ", ";

function parts(text: string): string[] {
  return text
    .split(",")
    .map((part) => part.trim().replace(/\.$/, ""))
    .filter(Boolean);
}

function sameWords(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

/** True when the comma-separated text already holds the phrase. */
export function hasPhrase(text: string, phrase: string): boolean {
  return parts(text).some((part) => sameWords(part, phrase));
}

/** Adds the phrase to the end of the comma-separated text, or takes it out when it is there. */
export function togglePhrase(text: string, phrase: string): string {
  const current = parts(text);
  const kept = current.filter((part) => !sameWords(part, phrase));
  const next = kept.length < current.length ? kept : [...current, phrase];
  const joined = next.join(SEPARATOR);
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}
