import { describe, expect, test } from "bun:test";
import type { Film } from "./schema";
import { buildSegmentContext } from "./segmentContext";
import { deriveSegments } from "./segmentation";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";

/** A one-Scene Film with a voice-only narrator who speaks one line. */
function filmWithNarrator(): Film {
  const base = withCharacter(filmWithScenes([5]), "Narrator");
  const narrator = base.characters[0];
  const narratorId = narrator?.id ?? "";
  return updateScene(
    {
      ...base,
      characters: base.characters.map((character) => ({
        ...character,
        offScreen: true,
        referenceImageId: "image-1",
      })),
    },
    0,
    {
      characterIds: [narratorId],
      dialogueLines: [dialogueLine(narratorId, 1, 3)],
    },
  );
}

function firstContext(film: Film) {
  const [segment] = deriveSegments(film);
  if (!segment) {
    throw new Error("The test film has no Segment");
  }
  return buildSegmentContext(film, segment);
}

describe("a voice-only Character", () => {
  test("speaks every line as a voiceover", () => {
    const [line] = firstContext(filmWithNarrator()).dialogueLines;
    expect(line?.voiceover).toBe(true);
  });

  test("gives H3 no reference image", () => {
    const [narrator] = firstContext(filmWithNarrator()).characters;
    expect(narrator?.hasReferenceImage).toBe(false);
  });
});
