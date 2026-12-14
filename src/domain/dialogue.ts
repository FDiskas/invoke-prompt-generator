const WORDS_PER_SECOND = 2.5;
const MIN_DIALOGUE_SECONDS = 1;

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function estimateDialogueSeconds(text: string): number {
  return Math.max(MIN_DIALOGUE_SECONDS, countWords(text) / WORDS_PER_SECOND);
}

/** Splits text into two halves at the word nearest to its middle. */
export function splitTextInHalf(text: string): [string, string] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const middle = Math.ceil(words.length / 2);
  return [words.slice(0, middle).join(" "), words.slice(middle).join(" ")];
}
