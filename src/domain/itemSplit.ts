import { splitTextInHalf } from "./dialogue";
import { newId } from "./factories";
import { roundToHundredths, type TrackName, updateScene } from "./filmEdits";
import { filmMusicOf } from "./filmMusic";
import type { ItemRef, PlacedCopy } from "./itemCopies";
import type { DialogueLine, Film, TimedItem } from "./schema";
import { MIN_ITEM_SECONDS } from "./trackPlacement";

/**
 * The two halves of an item, touching at its middle: the first keeps the id, the second gets a
 * new one. Undefined when a half would be shorter than `MIN_ITEM_SECONDS`.
 */
function halves<T extends TimedItem>(item: T): [T, T] | undefined {
  const middle = roundToHundredths((item.startSec + item.endSec) / 2);
  if (middle - item.startSec < MIN_ITEM_SECONDS) {
    return undefined;
  }
  return [
    { ...item, endSec: middle },
    { ...item, id: newId(), startSec: middle },
  ];
}

/** A Dialogue Line's halves also share its words: the first half says the first part. */
function dialogueHalves(
  line: DialogueLine,
): [DialogueLine, DialogueLine] | undefined {
  const parts = halves(line);
  if (!parts) {
    return undefined;
  }
  const [firstText, secondText] = splitTextInHalf(line.text);
  return [
    { ...parts[0], text: firstText },
    { ...parts[1], text: secondText },
  ];
}

function replaceWithHalves<T extends TimedItem>(
  items: readonly T[],
  itemId: string,
  split: (item: T) => [T, T] | undefined,
): { items: T[]; second: T } | undefined {
  const item = items.find((candidate) => candidate.id === itemId);
  const parts = item && split(item);
  if (!parts) {
    return undefined;
  }
  return {
    items: items.flatMap((candidate) =>
      candidate.id === itemId ? parts : [candidate],
    ),
    second: parts[1],
  };
}

function splitTrackItem(
  film: Film,
  ref: { track: TrackName; sceneId: string; itemId: string },
): PlacedCopy | undefined {
  const scene = film.scenes.find((candidate) => candidate.id === ref.sceneId);
  if (!scene) {
    return undefined;
  }
  const split =
    ref.track === "dialogueLines"
      ? replaceWithHalves(scene.dialogueLines, ref.itemId, dialogueHalves)
      : replaceWithHalves<TimedItem>(scene[ref.track], ref.itemId, halves);
  return (
    split && {
      film: updateScene(film, ref.sceneId, { [ref.track]: split.items }),
      ref: { ...ref, itemId: split.second.id },
    }
  );
}

/**
 * Cuts a Timeline item in two at its middle; both parts keep its description, a Dialogue Line
 * splits its words. Points at the second part. Undefined when the item is gone or too short.
 */
export function splitItem(film: Film, ref: ItemRef): PlacedCopy | undefined {
  if (ref.track !== "filmMusic") {
    return splitTrackItem(film, ref);
  }
  const split = replaceWithHalves(filmMusicOf(film), ref.itemId, halves);
  return (
    split && {
      film: { ...film, music: split.items },
      ref: { track: "filmMusic", itemId: split.second.id },
    }
  );
}
